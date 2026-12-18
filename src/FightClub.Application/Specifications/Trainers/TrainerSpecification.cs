using System.Linq.Expressions;
using FightClub.Application.DTOs.Common;
using FightClub.Application.DTOs.Trainers;
using FightClub.Application.Specifications.Common;
using FightClub.Domain.Entities;

namespace FightClub.Application.Specifications.Trainers;

public class TrainerSpecification : BaseSpecification<Trainer>
{
    private static readonly Dictionary<string, Expression<Func<Trainer, object>>> SortMap =
        new(StringComparer.OrdinalIgnoreCase)
        {
            ["firstname"] = x => x.FirstName,
            ["lastname"] = x => x.LastName,
            ["age"] = x => x.DateOfBirth
        };

    public TrainerSpecification(TrainerQueryDto query)
    {
        DateTime today = DateTime.UtcNow.Date;
        DateTime minBirth = today.AddYears(-(query.MaxAge ?? 100) - 1).AddDays(1);
        DateTime maxBirth = today.AddYears(-(query.MinAge ?? 0)).AddDays(1);

        AddCriteria(x =>
            (string.IsNullOrWhiteSpace(query.Search) ||
            x.FirstName.Contains(query.Search) ||
            x.LastName.Contains(query.Search)) &&

            (!query.MinAge.HasValue || x.DateOfBirth < maxBirth) &&
            (!query.MaxAge.HasValue || x.DateOfBirth >= minBirth)
        );

        var sortBy = query.SortBy;

        if (!SortMap.TryGetValue(sortBy ?? "name", out Expression<Func<Trainer, object>>? selector))
        {
            selector = x => x.LastName;
        }

        if ((query.SortOrder == SortOrder.Desc) != string.Equals(sortBy, "age", StringComparison.OrdinalIgnoreCase))
        {
            ApplyOrderByDescending(selector);
        }
        else
        {
            ApplyOrderBy(selector);
        }

        ApplyPaging((query.Page - 1) * query.PageSize, query.PageSize);
    }
}
