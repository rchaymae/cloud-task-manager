# Spec — cloud-task-manager

**Repo:** rchaymae/cloud-task-manager · **Local path:** /home/user/cloud-task-manager

## Purpose
Collaborative task manager: users register/login, create projects, invite teammates by email, manage tasks on a Kanban board (To do / In progress / Done), see per-project stats, and receive notifications when other members change things.

## Stack
- Backend: Java 21, Spring Boot 3.3.5, Spring Security OAuth2 resource server (self-issued HS256 JWT), Spring Data JPA, Flyway, Redis cache, Spring Cloud AWS SQS, springdoc-openapi. Package `com.chaymae.taskmanager`.
- Frontend: Angular 17 standalone components, Angular Material + CDK drag & drop; `/api` proxied to the backend (`proxy.conf.json`).
- Infra: docker-compose with PostgreSQL 16, Redis 7, LocalStack (SQS queue `task-events`).

## Functional requirements
1. **Auth** — `POST /api/auth/register`, `POST /api/auth/login` return a JWT; all other `/api/**` require `Authorization: Bearer`.
2. **Projects** — `GET/POST /api/projects` (projects I own or am a member of), edit/delete (owner only), `POST /api/projects/{id}/members` invite by email (owner only). Non-members get 403/404.
3. **Tasks** — `GET/POST /api/projects/{id}/tasks`; `PUT /api/tasks/{id}`; `PATCH /api/tasks/{id}/status`. Fields: title, description, priority, due date, status.
4. **Stats** — `GET /api/projects/{id}/stats` counts per status, cached in Redis, evicted on change.
5. **Notifications** — each change raises `ProjectActivityEvent`, forwarded AFTER COMMIT to SQS (`app.events.mode=sqs`) or handled in-process (`app.events.mode=direct`); a notification is created for every participant except the actor. `GET /api/notifications`.
6. **Errors** — RFC 7807 problem details for validation/403/404.
7. **Frontend** — login, register, projects list, Kanban board with drag & drop, task dialog, notifications bell menu.

## How to run (in this container — no Docker daemon)
- PostgreSQL 16 is running on localhost:5432; database `taskmanager`, user/password `taskmanager/taskmanager`. Redis on localhost:6379.
- No LocalStack: run backend with `EVENTS_MODE=direct` (and disable SQS autoconfig if needed) — e.g. `DB_URL=jdbc:postgresql://localhost:5432/taskmanager DB_USER=taskmanager DB_PASSWORD=taskmanager EVENTS_MODE=direct SERVER_PORT=8101 mvn spring-boot:run`.
- Frontend: `npm install && npx ng serve --port 4201` with proxy pointing at 8101 (do not commit the port change), or `npx ng build`.

## Acceptance criteria
- `mvn -q package -DskipTests` succeeds; backend starts and `/actuator/health` is UP.
- Smoke test via curl: register two users, user A creates project, invites B, creates a task, moves it to DONE; stats reflect it; B sees a notification; non-member C gets 403/404.
- Integration tests: run them if possible (they use Testcontainers → need Docker; if not available, document it and, optionally, make them runnable without Docker only if trivial).
- Frontend `ng build` succeeds; dev server serves the app; login + board work in a headless browser (Playwright is pre-installed).
