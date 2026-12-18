# How a bout becomes a result

[Project overview](../README.md) · [Executable example](../scripts/demo.sh)

```mermaid
sequenceDiagram
    participant Client
    participant API as FightController
    participant Service as Simulation service
    participant Fight as Fight aggregate
    participant DB as PostgreSQL
    Client->>API: Execute scheduled fight
    API->>Service: ExecuteAsync
    Service->>DB: Load fight and boxers
    Service->>Fight: Start
    loop Until finished
        Service->>Fight: Start round and apply score
    end
    Service->>Service: Apply result and update Elo
    Service->>DB: Save changes
    API-->>Client: 204 No Content
    Client->>API: Read the scorecard
```

## Decision 1 · Keep drafts and scheduled fights distinct

The [domain](../src/FightClub.Domain/Entities/Fight.cs) requires a scheduled bout before simulation. The creation endpoint accepts an optional offset-aware date and converts it to UTC. Without a date the bout remains a draft, preserving earlier creation behavior. There is currently no HTTP endpoint for rescheduling a draft.

## Decision 2 · Keep results consistent across reads

The [simulation service](../src/FightClub.Application/Services/FightSimulationService.cs) updates the fight and both boxers in a shared request-scoped EF Core context. A single save persists these changes. The response derives totals from recorded rounds so it does not need separate score columns.

## Verification boundary

The demo reads the result in a new request and rejects a sequential replay. It does not test simultaneous execution by two workers. Concurrent writes require separate testing and a concurrency strategy before a shared deployment.
