using FightClub.Domain.Entities;
using FightClub.Domain.Policies;

namespace FightClub.Domain.Tests.Policies;

[TestClass]
public sealed class EloRatingPolicyTests
{
    [TestMethod]
    [DataRow(0, 1500, 1500)]
    [DataRow(1, 1516, 1484)]
    [DataRow(2, 1484, 1516)]
    public void EqualRatedBoxersReceiveExpectedUpdates(int winner, int expectedA, int expectedB)
    {
        var birthDate = DateTime.UtcNow.AddYears(-25);
        var boxerA = new Boxer("John", "Doe", birthDate, 100);
        var boxerB = new Boxer("Jane", "Doe", birthDate, 100);
        Guid? winnerId = winner switch
        {
            1 => boxerA.Id,
            2 => boxerB.Id,
            _ => null
        };

        Assert.AreEqual((expectedA, expectedB), new EloRatingPolicy().Calculate(boxerA, boxerB, winnerId));
    }
}
