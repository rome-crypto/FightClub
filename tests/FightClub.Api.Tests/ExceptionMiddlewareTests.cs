using System.Text.Json;
using FightClub.Api.Middleware;
using FightClub.Application.Exceptions;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging.Abstractions;

namespace FightClub.Api.Tests;

[TestClass]
public sealed class ExceptionMiddlewareTests
{
    [TestMethod]
    [DataRow(StatusCodes.Status401Unauthorized)]
    [DataRow(StatusCodes.Status403Forbidden)]
    [DataRow(StatusCodes.Status409Conflict)]
    public async Task ReturnsApplicationStatusCodeAndError(int statusCode)
    {
        const string message = "Account request failed";
        var context = new DefaultHttpContext();
        using var body = new MemoryStream();
        context.Response.Body = body;
        var middleware = new ExceptionMiddleware(
            _ => throw new AccountRequestException(message, statusCode),
            NullLogger<ExceptionMiddleware>.Instance);

        await middleware.InvokeAsync(context);

        Assert.AreEqual(statusCode, context.Response.StatusCode);
        body.Position = 0;
        using var json = await JsonDocument.ParseAsync(body);
        Assert.AreEqual(message, json.RootElement.GetProperty("error").GetString());
    }

    private sealed class AccountRequestException(string message, int statusCode) : AppException(message, statusCode);
}
