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
            .ForMember(
                dest => dest.TotalScoreA,
                opt => opt.MapFrom(src => src.Rounds.Sum(round => round.ScoreA)))
            .ForMember(
                dest => dest.TotalScoreB,
                opt => opt.MapFrom(src => src.Rounds.Sum(round => round.ScoreB)));

        CreateMap<FightRound, RoundsDto>();

        CreateMap<RoundEvent, RoundEventDto>();
    }
}
