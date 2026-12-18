using System.Reflection;
using FightClub.Api.Demo;
using FightClub.Api.Middleware;
using FightClub.Application;
using FightClub.Infrastructure;
using FightClub.Infrastructure.Persistence;
using FluentValidation.AspNetCore;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.OpenApi.Models;
using Npgsql;

namespace FightClub.Api;

public class Program
{
    public static async Task Main(string[] args)
    {
        WebApplicationBuilder builder = WebApplication.CreateBuilder(args);

        bool demo = builder.Configuration.GetValue<bool>("Demo:Enabled");
        if (demo && builder.Configuration["DATABASE_URL"] is { Length: > 0 } url)
        {
            var uri = new Uri(url);
            string[] credentials = uri.UserInfo.Split(':', 2);
            builder.Configuration["ConnectionStrings:Default"] = new NpgsqlConnectionStringBuilder
            {
                Host = uri.Host,
                Port = uri.Port > 0 ? uri.Port : 5432,
                Database = Uri.UnescapeDataString(uri.AbsolutePath.TrimStart('/')),
                Username = Uri.UnescapeDataString(credentials[0]),
                Password = Uri.UnescapeDataString(credentials[1]),
                SslMode = uri.Query.Contains("sslmode=require", StringComparison.OrdinalIgnoreCase) ||
                          uri.Query.Contains("sslmode=verify-full", StringComparison.OrdinalIgnoreCase)
                    ? SslMode.VerifyFull
                    : SslMode.Prefer
            }.ConnectionString;
        }

        builder.Services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.AddFixedWindowLimiter("demo", limiter =>
            {
                limiter.PermitLimit = 120;
                limiter.Window = TimeSpan.FromMinutes(1);
                limiter.QueueLimit = 0;
            });
        });

        // Controllers
        builder.Services.AddControllers();

        // FluentValidation
        builder.Services
            .AddFluentValidationAutoValidation();

        // Swagger
        builder.Services.AddEndpointsApiExplorer();
        builder.Services.AddSwaggerGen(options =>
        {
            options.SwaggerDoc("v1", new OpenApiInfo
            {
                Title = "FightClub API",
                Version = "v1",
                Description = "Boxing match management system"
            });

            var xmlFile = $"{Assembly.GetExecutingAssembly().GetName().Name}.xml";
            var xmlPath = Path.Combine(AppContext.BaseDirectory, xmlFile);
            options.IncludeXmlComments(xmlPath);

            // Добавляем JWT авторизацию в Swagger
            options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
            {
                Name = "Authorization",
                Type = SecuritySchemeType.Http,
                Scheme = "Bearer",
                BearerFormat = "JWT",
                In = ParameterLocation.Header,
                Description = "Введите JWT токен в формате: Bearer {token}"
            });

            options.AddSecurityRequirement(new OpenApiSecurityRequirement
            {
                {
                    new OpenApiSecurityScheme
                    {
                        Reference = new OpenApiReference
                        {
                            Type = ReferenceType.SecurityScheme,
                            Id = "Bearer"
                        }
                    },
                Array.Empty<string>()
                }
            });
        });

        // Dependency Injection
        builder.Services.AddApplication();
        builder.Services.AddInfrastructure(builder.Configuration);

        // Health Checks
        builder.Services.AddHealthChecks()
            .AddNpgSql(
                builder.Configuration.GetConnectionString("Default")!,
                name: "PostgreSQL",
                tags: ["db", "postgresql"])
            .AddDbContextCheck<FightClubDbContext>(
                name: "FightClub EF Core",
                tags: ["db", "efcore"]);

        WebApplication app = builder.Build();

        // Exeption handling middleware
        app.UseMiddleware<ExceptionMiddleware>();

        //app.UseHttpsRedirection();

        // Swagger and database migration in development environment
        if (app.Environment.IsDevelopment())
        {
            app.UseSwagger();
            app.UseSwaggerUI();
        }

        if (app.Environment.IsDevelopment() || demo)
        {
            using IServiceScope scope = app.Services.CreateScope();

            FightClubDbContext db = scope.ServiceProvider.GetRequiredService<FightClubDbContext>();

            db.Database.Migrate();

            if (demo)
            {
                await DemoEndpoints.SeedAsync(scope.ServiceProvider);
            }
            else
            {
                await SeedData.InitializeAsync(scope.ServiceProvider);
            }
        }

        app.UseDefaultFiles();
        app.UseStaticFiles();

        app.MapHealthChecks("/health");

        if (demo)
        {
            app.Use(async (context, next) =>
            {
                if (!HttpMethods.IsGet(context.Request.Method) &&
                    !HttpMethods.IsHead(context.Request.Method) &&
                    !(HttpMethods.IsPost(context.Request.Method) &&
                      (context.Request.Path == "/api/demo/session" ||
                       context.Request.Path == "/api/demo/simulate")))
                {
                    context.Response.StatusCode = StatusCodes.Status403Forbidden;
                    await context.Response.WriteAsJsonAsync(new { error = "Public demo data is read-only." });
                    return;
                }

                await next();
            });
        }

        app.UseRateLimiter();
        app.UseAuthentication();
        app.UseAuthorization();

        app.MapControllers();
        if (demo)
        {
            app.MapPublicDemo();
        }

        await app.RunAsync();
    }
}
