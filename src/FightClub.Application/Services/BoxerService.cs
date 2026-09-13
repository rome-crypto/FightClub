using AutoMapper;
using AutoMapper.QueryableExtensions;
using FightClub.Application.DTOs.Boxers;
using FightClub.Application.DTOs.Common;
using FightClub.Application.Exceptions;
using FightClub.Application.Interfaces;
using FightClub.Application.Specifications.Boxers;
using FightClub.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace FightClub.Application.Services;

public class BoxerService(IRepository<Boxer> repo, IMapper mapper)
        : IBoxerService
{
    private readonly IMapper _mapper = mapper;
    private readonly IRepository<Boxer> _repository = repo;

    //command
    public async Task<BoxerResponseDto> CreateAsync(BoxerCreateDto dto, CancellationToken cancellationToken = default)
    {
        var boxer = new Boxer(
            dto.FirstName,
            dto.LastName,
            dto.BirthDate,
            dto.Weight,
            dto.TrainerId);

        await _repository.AddAsync(boxer, cancellationToken);
        await _repository.SaveChangesAsync(cancellationToken);

        return _mapper.Map<BoxerResponseDto>(boxer);
    }

    //command
    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        Boxer boxer = await _repository.GetByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Boxer not found");

        _repository.Delete(boxer);
        await _repository.SaveChangesAsync(cancellationToken);
    }

    //query
    public async Task<BoxerResponseDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        Boxer boxer = await _repository.GetByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Boxer not found");

        return _mapper.Map<BoxerResponseDto>(boxer);
    }

    //query
    public async Task<PagedResult<BoxerResponseDto>> GetPagedAsync(BoxerQueryDto query, CancellationToken cancellationToken = default)
    {
        var spec = new BoxerSpecification(query);

        List<BoxerResponseDto> items = await _repository
            .Query(spec)
            .ProjectTo<BoxerResponseDto>(_mapper.ConfigurationProvider)
            .ToListAsync(cancellationToken);

        var total = await _repository.CountAsync(spec, cancellationToken);

        return new PagedResult<BoxerResponseDto>()
        {
            Items = items,
            TotalCount = total,
            Page = query.Page,
            PageSize = query.PageSize
        };
    }

    //command
    public async Task UpdateAsync(Guid id, BoxerUpdateDto dto, CancellationToken cancellationToken = default)
    {
        Boxer boxer = await _repository.GetByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Boxer not found");

        if (dto.Weight.HasValue)
        {
            boxer.ChangeWeight(dto.Weight.Value);
        }
        if (dto.BirthDate.HasValue)
        {
            boxer.ChangeBirthDate(dto.BirthDate.Value);
        }
        if (!string.IsNullOrEmpty(dto.FirstName) )
        {
            boxer.Rename(dto.FirstName, boxer.LastName);
        }
        if (!string.IsNullOrEmpty(dto.LastName)) 
        { 
            boxer.Rename(boxer.FirstName, dto.LastName);
        }
        if (dto.TrainerId.HasValue)
        {
            boxer.AssignTrainer(dto.TrainerId.Value);
        }

        await _repository.SaveChangesAsync(cancellationToken);
    }
}
