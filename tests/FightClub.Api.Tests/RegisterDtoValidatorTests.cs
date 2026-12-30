using FightClub.Application.DTOs.Auth;
using FightClub.Application.Validators.Auth;

namespace FightClub.Api.Tests;

[TestClass]
public sealed class RegisterDtoValidatorTests
{
    [TestMethod]
    [DataRow(35, true)]
    [DataRow(36, false)]
    public void ChecksPasswordLengthInUtf8Bytes(int repetitions, bool valid)
    {
        var request = new RegisterDto
        {
            UserName = "new_user",
            Email = "new_user@example.com",
            Password = "A1" + new string('é', repetitions)
        };

        Assert.AreEqual(valid, new RegisterDtoValidator().Validate(request).IsValid);
    }

    [TestMethod]
    public void RejectsNullPassword()
    {
        var request = new RegisterDto
        {
            UserName = "new_user",
            Email = "new_user@example.com",
            Password = null!
        };

        Assert.IsFalse(new RegisterDtoValidator().Validate(request).IsValid);
    }
}
