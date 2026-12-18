using FightClub.Application.Exceptions;
using FightClub.Domain.Exceptions;

namespace FightClub.Api.Middleware;

/// <summary>
/// Middleware для исключений
/// </summary>
public partial class ExceptionMiddleware(RequestDelegate next, ILogger<ExceptionMiddleware> logger)
{
    private readonly RequestDelegate _next = next;

    [LoggerMessage(EventId = 1, Level = LogLevel.Error, Message = "Unhandled error for request {TraceId}")]
    private static partial void LogUnhandledError(ILogger logger, string traceId, Exception exception);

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
                LogUnhandledError(logger, context.TraceIdentifier, ex);
            }

            await context.Response.WriteAsJsonAsync(new
            {
                error = context.Response.StatusCode == 500 ? "Internal server error" : ex.Message
            });
        }
    }
}
