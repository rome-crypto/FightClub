using FightClub.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FightClub.Infrastructure.Persistence.Configurations;

public sealed class BoxerConfiguration
    : IEntityTypeConfiguration<Boxer>
{
    public void Configure(EntityTypeBuilder<Boxer> builder)
    {
        builder.HasKey(x => x.Id);

        builder.Property(x => x.FirstName)
            .HasMaxLength(100)
            .IsRequired();

        builder.Property(x => x.LastName)
            .HasMaxLength(100)
            .IsRequired();

        builder.Property(x => x.DateOfBirth)
            .IsRequired();

        builder.Property(x => x.Weight)
            .IsRequired();

        builder.Property(x => x.TrainerId);

        builder.OwnsOne(x => x.Statistics, owned =>
        {
            owned.Property(value => value.Wins);
            owned.Property(value => value.Losses);
            owned.Property(value => value.Draws);
            owned.Property(value => value.Knockouts);
            owned.Property(value => value.TechnicalKnockouts);
            owned.Property(value => value.KnockoutLosses);
            owned.Property(value => value.TechnicalKnockoutLosses);
            owned.Property(value => value.WinStreak);
            owned.Property(value => value.BestWinStreak);
            owned.Property(value => value.LastFightDate);
        });

        builder.OwnsOne(x => x.Ranking, owned =>
        {
            owned.Property(value => value.EloRating);
            owned.Property(value => value.RankingPoints);
        });
    }
}
