# FightClub

**Boxing simulation API** · C# · ASP.NET Core · PostgreSQL

[Live demo](https://fightclub-portfolio-cv7m.onrender.com/) · [Architecture](docs/architecture.md) · [Run locally](#run-locally) · [Verification](#verification-guide) · [Русская версия](#ru)

FightClub manages boxers, trainers and bouts. A manager can schedule a fight, run a round-by-round simulation and retrieve the result through the same HTTP API.

## Live demo

[**Open FightClub**](https://fightclub-portfolio-cv7m.onrender.com/) · [Service health](https://fightclub-portfolio-cv7m.onrender.com/health)

No account, installation or Docker required. The hosted dashboard contains fictional boxers, fights, trainers and rankings.

1. Select **Enter public demo**.
2. Select **Try a simulation** on the dashboard.
3. Keep the default two boxers and three rounds, then select **Simulate**.

Open the scorecard and compare the round scores and final total. The result is labelled **Simulation · unsaved**: it is not added to shared fight history and does not change boxer records. The public service may take time to wake up on the first visit.

The hosted guest experience runs from the separate [public demo deployment branch](https://github.com/rome-crypto/FightClub/tree/deploy/public-demo). The default branch's local example below uses authenticated management mode and **persists** its results.

## Run locally

Use Docker Compose v2, a POSIX shell and OpenSSL (plus curl and jq for the verification scripts). Run from the repository root with a fresh development database. Local ports are bound to loopback; this configuration is for development.

```sh
sh scripts/init-env.sh
docker compose up --build -d
```

Open the [FightClub dashboard](http://127.0.0.1:8080/) and sign in using the local development administrator credentials. The dashboard includes roster and trainer management, scheduling, simulation, scorecards and rankings. Role-based actions follow the API permissions. Open [Swagger UI](http://127.0.0.1:8080/swagger) or [health](http://127.0.0.1:8080/health). The development API applies migrations and creates `admin@fightclub.com` with the generated `ADMIN_PASSWORD` on first use. The setup script refuses to overwrite an existing `.env`.

Run `sh scripts/smoke.sh` with curl and jq to check the database, sign in and list fights. Stop with `docker compose down`. The database volume persists. Changing environment values does not rotate existing database or account passwords.

If the dashboard is not ready, inspect the service state and logs from the repository root:

```sh
docker compose ps
docker compose logs --tail=100 api db
```

Check that the generated `.env` exists and port 8080 is free. Do not share that file or delete the database volume as a troubleshooting shortcut.

For pgAdmin, run `docker compose --profile tools up -d` and open [localhost:5050](http://127.0.0.1:5050). Use `admin@example.org` and `PGADMIN_DEFAULT_PASSWORD`. PostgreSQL is accessible inside Compose as `db:5432`.

## Try a three-round fight

With the local stack running and curl and jq installed, run:

```sh
sh scripts/demo.sh
```

The script creates two fictional boxers and a fight in your local database. Each run adds new records. It prints the scorecard and each boxer's record, then verifies that executing the same fight twice cannot count a second result. The scores vary between runs.

When calling `POST /api/fights` directly, pass both boxer IDs, `rounds` and a future `fightDate` with a UTC offset. Omitting the date creates a draft. The simulation can run immediately for a scheduled bout. [Architecture and design decisions](docs/architecture.md).

## Project structure

| Project | Responsibility |
| --- | --- |
| [FightClub.Api](src/FightClub.Api/) | ASP.NET Core endpoints, authentication/authorization and HTTP integration. |
| [FightClub.Application](src/FightClub.Application/) | Use cases, DTOs, repository interfaces and simulation orchestration. |
| [FightClub.Domain](src/FightClub.Domain/) | Bout state, boxer records, round scoring, ending policies and results. |
| [FightClub.Infrastructure](src/FightClub.Infrastructure/) | Persistence and database integration. |
| [FightClub.Domain.Tests](tests/FightClub.Domain.Tests/) | Domain behaviour and result rules. |
| [FightClub.Api.Tests](tests/FightClub.Api.Tests/) | API-level tests. |

[Architecture and sequence diagram](docs/architecture.md) explains the scheduled-bout lifecycle, persistence and the limits of replay verification.

## Follow a fight through the code

Start with `POST /api/fights/{id}/execute`. This path shows how the application separates access control, simulation and scoring.

1. The [controller](src/FightClub.Api/Controllers/FightController.cs) checks the caller’s role and passes the fight ID to the simulation service.
2. The [simulation service](src/FightClub.Application/Services/FightSimulationService.cs) loads the fight and both boxers, runs the rounds and saves the outcome.
3. The [domain tests](tests/FightClub.Domain.Tests/Policies/) document how a bout ends and how Elo ratings change. The [result tests](tests/FightClub.Domain.Tests/Services/FightResultServiceTests.cs) cover the effect of a result on the participants.

## API at a glance

In the default branch's management API, all routes below require authentication. Guest behaviour on the hosted demo is separate.

| Request | Action | Access |
| --- | --- | --- |
| `GET /api/fights` | Browse a paginated list | Signed-in users |
| `GET /api/fights/{id}` | Inspect a bout | Signed-in users |
| `POST /api/fights` | Schedule a bout | Manager, Admin |
| `POST /api/fights/{id}/execute` | Run the simulation | Manager, Admin |
| `POST /api/fights/{id}/cancel` | Cancel a bout | Manager, Admin |
| `DELETE /api/fights/{id}` | Delete a record | Admin |

## Build and test

Use the [.NET 10 LTS SDK](https://dotnet.microsoft.com/en-us/download/dotnet/10.0) from the repository root to reproduce the [CI build and tests](.github/workflows/ci.yml).

```sh
dotnet restore FightClub.slnx
dotnet build FightClub.slnx --configuration Release --no-restore
dotnet test FightClub.slnx --configuration Release --no-build
```

To focus on the boxing rules, run `dotnet test tests/FightClub.Domain.Tests`.

## Verification guide

The examples verify different behaviours; a successful build alone does not demonstrate a complete workflow.

| Check | Expected evidence |
| --- | --- |
| [Smoke script](scripts/smoke.sh) | Health responds, anonymous fight listing returns 401, administrator login and authenticated listing succeed. |
| [Local demo script](scripts/demo.sh) | A new bout finishes after three rounds, totals match the recorded scores, the second execution returns 400 and each boxer's record contains one result. |
| [Public demo](#live-demo) | Guest dashboard opens and a three-round unsaved scorecard is displayed. The demo exercise does not require the administrator login. |
| [CI workflow](.github/workflows/ci.yml) | Restore, Release build, tests, formatting and Docker image build. |

Run `python3 scripts/verify-auth.py` after the Release build to exercise registration, login, concurrent refresh, server-side role checks and throttling against a disposable PostgreSQL cluster. It requires Python 3 and local PostgreSQL server binaries. Set `PG_BINDIR` if `pg_config --bindir` does not point to the server binaries.

Recorded verification: [default branch build/test run](https://github.com/rome-crypto/FightClub/actions/runs/50234647351) and [public-demo integration/browser job](https://github.com/rome-crypto/FightClub/actions/runs/50235883110/job/154936656807) refer to their respective commits. The hosted guest walkthrough was manually checked on 2026-12-27. These are historical results rather than an uptime or latest-commit guarantee.

The local script creates new records on each run and checks **sequential** replay of the same bout. It does not establish safety under simultaneous execution. See [verification boundary](docs/architecture.md#verification-boundary).

> Upgrading from an older checkout? Treat previously committed credentials as public. Rotate any reused values and back up existing data before switching configuration.

---

<a id="ru"></a>

## FightClub на русском

**[Открыть публичное демо](https://fightclub-portfolio-cv7m.onrender.com/).** Без регистрации и локального запуска: **Enter public demo → Try a simulation → Simulate**. Оставьте двух выбранных боксёров и три раунда. В карточке результата видны очки по раундам и итоговый счёт; отметка **Simulation · unsaved** означает, что результат не сохранён в общей истории. При первом открытии дайте сервису время запуститься.

Публичное демо развёрнуто из отдельной ветки; основной код демонстрирует авторизованный сценарий с сохранением результата.

[Веб-интерфейс](http://127.0.0.1:8080/) доступен после запуска Compose. Войдите под локальным администратором и управляйте спортсменами, тренерами, боями и рейтингом.

После [запуска](#run-locally) выполните `sh scripts/demo.sh`. Нужны curl и jq. Скрипт создаёт двух вымышленных боксёров и бой на три раунда, выводит счёт и проверяет, что повторный запуск боя не меняет статистику. Данные сохраняются в локальной БД.

Серверное приложение для учёта боксёров, тренеров и поединков. Менеджер создаёт бой и запускает симуляцию по раундам. Авторизованные пользователи могут посмотреть список боёв и подробности каждого поединка.

**С чего начать знакомство с кодом**

- [Контроллер](src/FightClub.Api/Controllers/FightController.cs) определяет, кто может запустить, отменить или удалить бой.
- [Сервис симуляции](src/FightClub.Application/Services/FightSimulationService.cs) загружает участников, проводит бой и сохраняет результат.
- [Тесты правил](tests/FightClub.Domain.Tests/Policies/) показывают, когда заканчивается поединок и как меняется рейтинг Эло.

[Структура решения](#project-structure), [архитектурная диаграмма](docs/architecture.md) и [проверки](#verification-guide) показывают, как пройти путь от HTTP-запроса до записи результата в БД. Локальный сценарий проверяет повторный последовательный запуск одного боя, а не конкурентное выполнение.

Для проверки доменной логики выполните `dotnet test tests/FightClub.Domain.Tests` из корня проекта. [Команды сборки всего решения](#build-and-test) приведены выше. [Локальный запуск](#run-locally) создаёт отдельные пароли для новой БД и администратора. Если раньше использовали пароли из репозитория, смените их в самих сервисах.
