# FightClub

**Boxing simulation API** · C# · ASP.NET Core · PostgreSQL

[Русская версия](#ru) · [API controllers](src/FightClub.Api/Controllers/) · [Domain tests](tests/FightClub.Domain.Tests/) · [CI](.github/workflows/ci.yml)

FightClub manages boxers, trainers and bouts. A manager can schedule a fight, run a round-by-round simulation and retrieve the result through the same HTTP API.

## Live Demo

[Open FightClub](https://fightclub-portfolio-cv7m.onrender.com/) · [Health check](https://fightclub-portfolio-cv7m.onrender.com/health)

See the [fight desk design notes](docs/design.md) for the UI references, layout and accessibility decisions.

![FightClub overview with the next bout, recent results and Elo leaderboard](docs/fight-desk.png)

Select **Enter public demo**, browse the fictional roster, then choose **Try a simulation**. Pick two different boxers and press **Simulate**. Compare the round scores, then reopen **Fights**: the simulation is never added to shared history.

The free Render service may sleep between visits. Allow time for a cold start on the first request. No account is required.

## Public portfolio deployment

The live site uses [Render with external PostgreSQL](render-neon.yaml) and a dedicated Neon database. Guests can run the .NET simulation engine, but management endpoints reject writes.

For a separate short-lived deployment, the [all-Render Blueprint](render.yaml) creates a free Docker web service and a fresh demo PostgreSQL database.

Deploy with the Blueprint from this repository. Render generates the JWT secret and wires the private database URL. Never point the public demo at an existing club database. The free database expires after 30 days and the web service may sleep after inactivity. Local management mode is unchanged.

### Long-lived free hosting alternatives

- [External PostgreSQL Blueprint](render-neon.yaml): a free Render web service using an existing PostgreSQL connection URI supplied privately during deployment. A free-tier Neon project is one option; use a dedicated database and a TLS connection. No database or credentials are provisioned by this Blueprint.
- Self-hosted public demo: use a separate Compose project and expose only its HTTP port through a reverse proxy or Tailscale Funnel. PostgreSQL stays on the private Docker network.

```sh
sh scripts/init-env.sh  # only when .env does not already exist
docker compose -p fightclub-public -f docker-compose.yml -f compose.public-demo.yml up --build -d
```

Open [the demo](http://127.0.0.1:8080/health) to check readiness before enabling a public tunnel. Do not share the database port or a local management-mode API. The Compose project has a separate persistent database volume. Stop any other process using port 8080 before starting it.

## Run locally

Use Docker Compose v2, a POSIX shell and OpenSSL. Run from the repository root with a fresh development database.

```sh
sh scripts/init-env.sh
docker compose up --build -d
```

Open the [FightClub dashboard](http://127.0.0.1:8080/) and sign in using the local development administrator credentials. The dashboard includes roster and trainer management, scheduling, simulation, scorecards and rankings. Role-based actions follow the API permissions. Open [Swagger UI](http://127.0.0.1:8080/swagger) or [health](http://127.0.0.1:8080/health). The development API applies migrations and creates `admin@fightclub.com` with the generated `ADMIN_PASSWORD` on first use. The setup script refuses to overwrite an existing `.env`.

Run `sh scripts/smoke.sh` with curl and jq to check the database, sign in and list fights. Stop with `docker compose down`. The database volume persists. Changing environment values does not rotate existing database or account passwords.

For pgAdmin, run `docker compose --profile tools up -d` and open [localhost:5050](http://127.0.0.1:5050). Use `admin@example.org` and `PGADMIN_DEFAULT_PASSWORD`. PostgreSQL is accessible inside Compose as `db:5432`.

## Try a three-round fight

With the local stack running and curl and jq installed, run:

```sh
sh scripts/demo.sh
```

The script creates two fictional boxers and a fight in your local database. Each run adds new records. It prints the scorecard and each boxer's record, then verifies that executing the same fight twice cannot count a second result. The scores vary between runs.

When calling `POST /api/fights` directly, pass both boxer IDs, `rounds` and a future `fightDate` with a UTC offset. Omitting the date creates a draft. The simulation can run immediately for a scheduled bout. [Architecture and design decisions](docs/architecture.md).

## Follow a fight through the code

Start with `POST /api/fights/{id}/execute`. This path shows how the application separates access control, simulation and scoring.

1. The [controller](src/FightClub.Api/Controllers/FightController.cs) checks the caller’s role and passes the fight ID to the simulation service.
2. The [simulation service](src/FightClub.Application/Services/FightSimulationService.cs) loads the fight and both boxers, runs the rounds and saves the outcome.
3. The [domain tests](tests/FightClub.Domain.Tests/Policies/) document how a bout ends and how Elo ratings change. The [result tests](tests/FightClub.Domain.Tests/Services/FightResultServiceTests.cs) cover the effect of a result on the participants.

## API at a glance

All routes below require authentication.

| Request | Action | Access |
| --- | --- | --- |
| `GET /api/fights` | Browse a paginated list | Signed-in users |
| `GET /api/fights/{id}` | Inspect a bout | Signed-in users |
| `POST /api/fights` | Schedule a bout | Manager, Admin |
| `POST /api/fights/{id}/execute` | Run the simulation | Manager, Admin |
| `POST /api/fights/{id}/cancel` | Cancel a bout | Manager, Admin |
| `DELETE /api/fights/{id}` | Delete a record | Admin |

## Build and test

Use a .NET SDK that supports the [solution format](FightClub.slnx) and the .NET 9 target. From the repository root, run the same build and test commands as CI.

```sh
dotnet restore FightClub.slnx
dotnet build FightClub.slnx --configuration Release --no-restore
dotnet test FightClub.slnx --configuration Release --no-build
```

To focus on the boxing rules, run `dotnet test tests/FightClub.Domain.Tests`.

> Upgrading from an older checkout? Treat previously committed credentials as public. Rotate any reused values and back up existing data before switching configuration.

---

<a id="ru"></a>

## FightClub на русском

[Веб-интерфейс](http://127.0.0.1:8080/) доступен после запуска Compose. Войдите под локальным администратором и управляйте спортсменами, тренерами, боями и рейтингом.

После [запуска](#run-locally) выполните `sh scripts/demo.sh`. Нужны curl и jq. Скрипт создаёт двух вымышленных боксёров и бой на три раунда, выводит счёт и проверяет, что повторный запуск боя не меняет статистику. Данные сохраняются в локальной БД.

Серверное приложение для учёта боксёров, тренеров и поединков. Менеджер создаёт бой и запускает симуляцию по раундам. Авторизованные пользователи могут посмотреть список боёв и подробности каждого поединка.

**С чего начать знакомство с кодом**

- [Контроллер](src/FightClub.Api/Controllers/FightController.cs) определяет, кто может запустить, отменить или удалить бой.
- [Сервис симуляции](src/FightClub.Application/Services/FightSimulationService.cs) загружает участников, проводит бой и сохраняет результат.
- [Тесты правил](tests/FightClub.Domain.Tests/Policies/) показывают, когда заканчивается поединок и как меняется рейтинг Эло.

Для проверки доменной логики выполните `dotnet test tests/FightClub.Domain.Tests` из корня проекта. [Команды сборки всего решения](#build-and-test) приведены выше. [Локальный запуск](#run-locally) создаёт отдельные пароли для новой БД и администратора. Если раньше использовали пароли из репозитория, смените их в самих сервисах.
