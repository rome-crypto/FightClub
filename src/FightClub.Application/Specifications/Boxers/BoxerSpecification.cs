using System.Linq.Expressions;
using FightClub.Application.DTOs.Boxers;
using FightClub.Application.DTOs.Common;
using FightClub.Application.Specifications.Common;
using FightClub.Domain.Entities;

namespace FightClub.Application.Specifications.Boxers;

public class BoxerSpecification : BaseSpecification<Boxer>
{
    private static readonly Dictionary<string, Expression<Func<Boxer, object>>> SortMap =
        new(StringComparer.OrdinalIgnoreCase)
        {
            ["firstname"] = x => x.FirstName,
            ["lastname"] = x => x.LastName,
            ["age"] = x => x.DateOfBirth,
            ["weight"] = x => x.Weight,
            ["elo"] = x => x.Ranking.EloRating,
            ["wins"] = x => x.Statistics.Wins
        };

    public BoxerSpecification(BoxerQueryDto query)
    {
        DateTime today = DateTime.UtcNow.Date;
        DateTime minBirth = today.AddYears(-(query.MaxAge ?? 100) - 1).AddDays(1);
        DateTime maxBirth = today.AddYears(-(query.MinAge ?? 0)).AddDays(1);

        AddCriteria(x =>
            (string.IsNullOrWhiteSpace(query.Search) ||
             x.FirstName.Contains(query.Search) ||
             x.LastName.Contains(query.Search)) &&

            (string.IsNullOrWhiteSpace(query.WeightCategory) ||
             (query.WeightCategory == "Lightweight" && x.Weight < 70) ||
             (query.WeightCategory == "Middleweight" && x.Weight >= 70 && x.Weight < 90) ||
             (query.WeightCategory == "Heavyweight" && x.Weight >= 90)) &&

            (!query.MinAge.HasValue || x.DateOfBirth < maxBirth) &&
            (!query.MaxAge.HasValue || x.DateOfBirth >= minBirth)
        );

        var sortBy = query.SortBy;

        if (!SortMap.TryGetValue(sortBy ?? "lastname", out Expression<Func<Boxer, object>>? selector))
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
