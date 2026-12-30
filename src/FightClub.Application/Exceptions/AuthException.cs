namespace FightClub.Application.Exceptions;

public sealed class AuthException(string message, HttpStatusCode statusCode) : AppException(message, (int)statusCode);
