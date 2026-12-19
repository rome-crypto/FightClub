namespace FightClub.Application.Exceptions;

public sealed class LoginRejectedException(bool deactivated = false) : AppException(
    deactivated ? "User account is deactivated" : "Invalid email or password",
    (int)(deactivated ? HttpStatusCode.Forbidden : HttpStatusCode.Unauthorized))
{
}
