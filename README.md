FightClub

A boxing fight management and simulation platform built with C# and .NET.

FightClub is a backend-focused project for managing boxers, trainers, and fights, with domain-driven business rules, Elo-based ranking, fight simulation, and token-based authentication.

The project is built around a layered architecture, with a dedicated domain model, application services, infrastructure implementations, and a REST API.

Features

* Boxer management — create, update, retrieve, and query boxer profiles.
* Trainer management — manage trainers and their associated information.
* Fight management — represent fights, track their status and results, and store round-by-round details.
* Fight simulation — simulate rounds using a dedicated round simulator and aggregate the results.
* Elo rating system — calculate relative boxer rankings using a dedicated domain policy.
* Fight-ending rules — encapsulate fight-ending conditions in a separate policy.
* Boxer statistics — model ranking and statistical information using dedicated value objects.
* Authentication and authorization — JWT-based authentication infrastructure, refresh-token models, roles, and permissions.
* Input validation — validate request DTOs through dedicated validators.
* Querying and pagination — reusable specifications and paged query models.
* Exception handling — centralized API exception middleware.
* Web interface — a lightweight frontend served by the API application.
* Automated tests and CI — domain-focused tests and GitHub Actions workflows.

Tech Stack

Technology	Purpose
C#	Primary programming language
.NET / ASP.NET Core	Web API and application hosting
Entity Framework Core	Object-relational mapping and persistence
JWT Bearer	API authentication
AutoMapper	Object-to-object mapping
FluentValidation	Request validation
Docker / Docker Compose	Containerization and local environment
MSTest	Automated testing
GitHub Actions	CI, Docker workflows, and release automation
HTML, CSS, JavaScript	Lightweight web interface

Architecture

The solution is organized into four main projects, following a layered architecture with dependency inversion.

rome-crypto-fightclub/
├── src/
│   ├── FightClub.Api/             # HTTP API and web interface
│   ├── FightClub.Application/     # Use cases and application services
│   ├── FightClub.Domain/          # Business rules and domain model
│   └── FightClub.Infrastructure/  # Persistence and external concerns
├── tests/
│   ├── FightClub.Api.Tests/
│   └── FightClub.Domain.Tests/
├── .github/workflows/
├── docker-compose.yml
└── FightClub.slnx

Domain

FightClub.Domain contains the core business model, independently of the web and persistence layers.

Key components:

* Entities: Boxer, Trainer, Fight, FightRound, and RoundEvent.
* Value objects: BoxerRanking, BoxerStatistics, FightOutcome, RoundScore, and WeightCategory.
* Policies: EloRatingPolicy and BoxingFightEndingPolicy.
* Domain services: FightResultService.
* Identity model: users, roles, permissions, and refresh tokens.

The domain layer encapsulates boxing-related rules and provides dedicated abstractions for rating calculations and fight outcomes.

Application

FightClub.Application coordinates application use cases and business operations.

It includes:

* Authentication, boxer, trainer, and fight services.
* DTOs for requests and responses.
* FluentValidation validators.
* Mapping profiles.
* Repository and unit-of-work abstractions.
* Specifications for filtering, querying, and retrieving related entities.
* Application-specific exceptions and dependency registration.

This layer keeps application workflows separate from HTTP handling and infrastructure implementations.

Infrastructure

FightClub.Infrastructure implements persistence and technical concerns.

Its main components include:

* Entity Framework Core DbContext.
* Entity configurations.
* Repository and unit-of-work implementations.
* Database migrations and seed data.
* JWT provider and password hasher.
* Date/time abstraction implementation.
* Infrastructure dependency registration.

API

FightClub.Api exposes the application’s functionality over HTTP.

It contains controllers for authentication, boxers, fights, and trainers, along with centralized exception middleware and a static frontend.

Fight Simulation

Fight simulation is separated into dedicated application services and abstractions:

* IFightSimulationService coordinates simulation.
* IRoundSimulator defines the round simulation contract.
* RandomRoundSimulator provides a random-based round simulator.
* FightResultService handles fight-result logic.
* BoxingFightEndingPolicy encapsulates fight-ending rules.

This separation makes the simulation logic easier to test and allows alternative implementations of round simulation without coupling the domain model to a specific simulation algorithm.

Elo Rating

FightClub includes an Elo rating policy to model relative boxer strength.

For a standard Elo calculation, the expected score for boxer (A) is:

[
E_A = \frac{1}{1 + 10^{(R_B-R_A)/400}}
]

The updated rating is:

[
R’_A = R_A + K(S_A-E_A)
]

Where:

* (R_A) and (R_B) are the pre-fight ratings.
* (E_A) is the expected score.
* (S_A) is the actual score.
* (K) controls the magnitude of rating changes.

The exact rating behavior is defined by the project’s EloRatingPolicy. The equations above describe the standard Elo model rather than every implementation-specific rule.

Authentication and Authorization

The project contains a token-based authentication subsystem with:

* Registration and login DTOs.
* JWT generation through IJwtProvider.
* Password hashing through IPasswordHasher.
* Refresh-token domain models.
* Role and permission entities.
* Dedicated authentication validators.

Authentication-related business logic is implemented in the application layer, while cryptographic and token-generation implementations reside in infrastructure.

Data Access

The persistence layer uses Entity Framework Core and follows the repository and unit-of-work patterns.

The application layer defines repository abstractions and reusable specifications, allowing query criteria and data-access implementation details to remain separate.

Query DTOs and shared pagination models provide a foundation for consistent filtering, sorting, and paginated responses.

Getting Started

Prerequisites

* .NET SDK compatible with the project configuration.
* Docker and Docker Compose for containerized execution.
* Git.

Clone the repository

git clone <repository-url>
cd rome-crypto-fightclub

Run with Docker Compose

The repository includes a Docker Compose configuration and a Dockerfile for the API.

docker compose up --build

The exact services, ports, and required environment variables are defined in docker-compose.yml and the application configuration files.

Run locally

Restore dependencies and build the solution:

dotnet restore FightClub.slnx
dotnet build FightClub.slnx

Run the API:

dotnet run --project src/FightClub.Api/FightClub.Api.csproj

Configure any required database connection strings, JWT settings, and other environment-specific values before starting the application.

The API’s actual address and available documentation endpoints depend on the launch profile and application configuration.

Testing

The solution contains separate API and domain test projects.

The domain tests cover components including:

* Boxer, fight, and trainer entities.
* Elo rating policy.
* Fight-ending policy.
* Fight result service.
* Boxer statistics value object.

Run the test suite with:

dotnet test FightClub.slnx

Continuous Integration

GitHub Actions workflows are located in .github/workflows/:

* ci.yml — continuous integration.
* docker.yml — Docker-related automation.
* release.yml — release automation.

The precise triggers, checks, and publishing behavior are defined in the individual workflow files.

Project Goals

FightClub serves as a practical exploration of:

* Layered architecture and dependency inversion.
* Domain modeling and business-rule encapsulation.
* REST API development with ASP.NET Core.
* Authentication and authorization design.
* Specification-based querying and pagination.
* Simulation and rating algorithms.
* Automated testing and CI/CD workflows.
* Containerized application development.

License

See LICENSE.txt for the project’s license information.