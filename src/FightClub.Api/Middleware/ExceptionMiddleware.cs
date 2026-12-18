using FightClub.Application.Exceptions;
using FightClub.Domain.Exceptions;

namespace FightClub.Api.Middleware;

/// <summary>
/// Middleware для исключений
/// </summary>
public class ExceptionMiddleware(RequestDelegate next)
{
    private readonly RequestDelegate _next = next;

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex) when (!context.Response.HasStarted && !context.RequestAborted.IsCancellationRequested)
        {
            context.Response.ContentType = "application/json";

            context.Response.StatusCode = ex switch
            {
                NotFoundException => 404,
                DomainException => 400,
                AppException => 400,
                _ => 500
            };

            if (context.Response.StatusCode == 500)
            {
                context.RequestServices.GetRequiredService<ILogger<ExceptionMiddleware>>()
                    .LogError(ex, "Unhandled error for request {TraceId}", context.TraceIdentifier);
            }

            await context.Response.WriteAsJsonAsync(new
            {
                error = context.Response.StatusCode == 500 ? "Internal server error" : ex.Message
            });
        }
    }
}
