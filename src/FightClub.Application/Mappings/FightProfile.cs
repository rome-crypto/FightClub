using AutoMapper;
using FightClub.Application.DTOs.Fights;
using FightClub.Application.DTOs.Fights.FightDetails;
using FightClub.Domain.Entities;

namespace FightClub.Application.Mappings;

public sealed class FightProfile : Profile
{
    public FightProfile()
    {
        CreateMap<Fight, FightResponseDto>()
            .ForMember(d => d.TotalScoreA, o => o.MapFrom(f => f.Rounds.Sum(r => r.ScoreA)))
            .ForMember(d => d.TotalScoreB, o => o.MapFrom(f => f.Rounds.Sum(r => r.ScoreB)));

        CreateMap<FightRound, RoundsDto>();

        CreateMap<RoundEvent, RoundEventDto>();
    }
}
