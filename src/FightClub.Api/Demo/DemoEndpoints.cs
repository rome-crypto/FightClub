using AutoMapper;
using FightClub.Application.Common.Interfaces.Authentication;
using FightClub.Application.DTOs.Fights;
using FightClub.Application.Interfaces;
using FightClub.Domain.Entities;
using FightClub.Domain.Enums;
using FightClub.Domain.Identity;
using FightClub.Domain.Policies;
using FightClub.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace FightClub.Api.Demo;

public static class DemoEndpoints
{
    public static void MapPublicDemo(this WebApplication app)
    {
        app.MapGet("/api/demo", () => Results.Ok(new { enabled = true }));
        app.MapPost("/api/demo/session", (IJwtProvider jwt) =>
        {
            var viewer = new User("Demo visitor", "visitor@example.invalid", string.Empty);
            viewer.AddRole(new Role("User"));
            return Results.Ok(new { accessToken = jwt.GenerateAccessToken(viewer) });
        }).RequireRateLimiting("demo");

        app.MapPost("/api/demo/simulate", async (FightCreateDto dto, FightClubDbContext db,
            IRoundSimulator simulator, IFightEndingPolicy ending, IMapper mapper, CancellationToken token) =>
        {
            if (dto.BoxerAId == dto.BoxerBId || dto.Rounds is < 1 or > 12)
            {
                return Results.BadRequest(new { error = "Choose two different boxers and 1–12 rounds." });
            }

            var count = await db.Boxers.CountAsync(b => b.Id == dto.BoxerAId || b.Id == dto.BoxerBId, token);
            if (count != 2)
            {
                return Results.NotFound(new { error = "Boxers not found." });
            }

            var fight = new Fight(dto.BoxerAId, dto.BoxerBId, DateTime.UtcNow.AddDays(1), dto.Rounds);
            fight.Start();
            while (fight.Status != FightStatus.Finished)
            {
                fight.StartRound();
                fight.EndCurrentRound(simulator.Simulate(fight.BoxerAId, fight.BoxerBId), ending);
            }

            return Results.Ok(mapper.Map<FightResponseDto>(fight));
        }).RequireAuthorization().RequireRateLimiting("demo");
    }

    public static async Task SeedAsync(IServiceProvider services)
    {
        var db = services.GetRequiredService<FightClubDbContext>();
        if (await db.Boxers.AnyAsync())
        {
            return;
        }

        var trainer = new Trainer("Morgan", "Hayes", new DateTime(1980, 3, 5, 0, 0, 0, DateTimeKind.Utc));
        var birth = new DateTime(1999, 2, 1, 0, 0, 0, DateTimeKind.Utc);
        var boxers = new Boxer[]
        {
            new("Alex", "Stone", birth, 76, trainer.Id),
            new("Sam", "Reed", birth, 74, trainer.Id),
            new("Jordan", "Vale", birth, 78, trainer.Id),
            new("Casey", "Brooks", birth, 75, trainer.Id)
        };
        var firstFight = new Fight(boxers[0].Id, boxers[1].Id, DateTime.UtcNow.AddDays(1), 3);
        var nextFight = new Fight(boxers[2].Id, boxers[3].Id, DateTime.UtcNow.AddDays(2), 3);
        db.Trainers.Add(trainer);
        db.Boxers.AddRange(boxers);
        db.Fights.AddRange(firstFight, nextFight);
        await db.SaveChangesAsync();

        await services.GetRequiredService<IFightSimulationService>()
            .ExecuteAsync(firstFight.Id, CancellationToken.None);
    }
}
