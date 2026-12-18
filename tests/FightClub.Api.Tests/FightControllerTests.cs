using FightClub.Api.Controllers;
using FightClub.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace FightClub.Api.Tests;

[TestClass]
public sealed class FightControllerTests
{
    [TestMethod]
    public async Task ExecuteForwardsFightAndCancellationTokenAndReturnsNoContent()
    {
        var simulation = new RecordingSimulation();
        var controller = new FightController(null!, simulation);
        var id = Guid.NewGuid();
        using var source = new CancellationTokenSource();

        IActionResult result = await controller.Execute(id, source.Token);

        Assert.IsInstanceOfType<NoContentResult>(result);
        Assert.AreEqual(id, simulation.FightId);
        Assert.AreEqual(source.Token, simulation.Token);
    }

    private sealed class RecordingSimulation : IFightSimulationService
    {
        public Guid FightId { get; private set; }
        public CancellationToken Token { get; private set; }

        public Task ExecuteAsync(Guid fightId, CancellationToken cancellationToken)
        {
            FightId = fightId;
            Token = cancellationToken;
            return Task.CompletedTask;
        }

        public Task CancelAsync(Guid fightId, CancellationToken cancellationToken)
            => throw new NotSupportedException();
    }
}
