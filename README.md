# Cloud Task Manager

[![CI](https://github.com/rchaymae/cloud-task-manager/actions/workflows/ci.yml/badge.svg)](https://github.com/rchaymae/cloud-task-manager/actions/workflows/ci.yml)

A collaborative task management app: create projects, invite teammates, organize tasks on a Kanban board, and get notified when something changes.

Built with **Spring Boot 3 (Java 21)**, **Angular 17**, **PostgreSQL**, **Redis** and **AWS SQS**, fully containerized with Docker Compose.

<!-- Add your screenshots here, e.g. docs/board.png -->
<!-- ![Kanban board](docs/board.png) -->

## Features

- **Authentication**: register / login with JWT (stateless Spring Security resource server)
- **Projects**: create, edit and delete projects; owners invite members by email
- **Kanban board**: drag & drop tasks between *To do*, *In progress* and *Done*
- **Tasks**: title, description, priority, due date (overdue tasks highlighted)
- **Live stats**: task counts and progress per project, **cached in Redis**
- **Notifications**: every change publishes an event to **AWS SQS**; a consumer turns it into notifications for the other project members
- **API docs**: Swagger UI generated from the code (springdoc-openapi)
- **Chat assistant**: ask questions like *"How is my Website launch project going?"* or *"Which tasks are overdue?"*. Claude answers using read-only tools that only see the projects you have access to

## Architecture

```mermaid
flowchart LR
    UI[Angular 17 SPA<br/>Angular Material + CDK] -->|REST + JWT| API[Spring Boot 3 API]
    API --> DB[(PostgreSQL<br/>Flyway migrations)]
    API <-->|cache project stats| R[(Redis)]
    API -->|task events| Q[[AWS SQS<br/>task-events]]
    Q -->|@SqsListener| API
    API -->|notifications| DB
```

**How an event flows:**

1. A user moves a task to *Done*. `TaskService` updates it and raises a `ProjectActivityEvent` inside the transaction.
2. `AfterCommitActivityForwarder` (`@TransactionalEventListener(AFTER_COMMIT)`) sends it to SQS **only after the commit succeeds**, so rolled-back changes never trigger notifications.
3. `SqsActivityListener` consumes the message and `NotificationService` creates a notification for every project participant except the person who made the change.
4. The stats cache for that project is evicted; the next request recomputes and re-caches it.

## Tech stack

| Layer | Technologies |
|---|---|
| Backend | Java 21, Spring Boot 3.3, Spring Security (OAuth2 resource server, JWT), Spring Data JPA, Bean Validation, Actuator |
| Database | PostgreSQL 16, Flyway |
| Cache | Redis 7 (Spring Cache, transaction-aware) |
| Messaging | AWS SQS via Spring Cloud AWS 3 (LocalStack for local development) |
| Frontend | Angular 17 (standalone components, signals, new control flow), Angular Material, CDK drag & drop |
| Tests | JUnit 5, MockMvc, Testcontainers (PostgreSQL) |
| DevOps | Docker multi-stage builds, Docker Compose, Nginx |

## Run it locally

**Requirements:** Docker and Docker Compose.

```bash
docker compose up --build
```

| Service | URL |
|---|---|
| App | http://localhost:8081 |
| API | http://localhost:8080 |
| Swagger UI | http://localhost:8080/swagger-ui.html |

Create two accounts, add the second one as a member of a project, then move tasks around with the first account. The second account will see notifications in the bell menu.

### Chat assistant (optional)

The chat button (bottom right) needs an Anthropic API key. Create one in the [Claude Console](https://platform.claude.com/), then put it in a `.env` file next to `docker-compose.yml` (already ignored by git):

```
ANTHROPIC_API_KEY=your-key-here
```

and restart with `docker compose up --build`. Without a key the app works normally and the chat says it is not configured. In development mode, export `ANTHROPIC_API_KEY` in the terminal where you run `mvn spring-boot:run`.

How it works: `POST /api/chat` sends the question to Claude with three read-only tools (`list_projects`, `get_project_stats`, `search_tasks`). Each tool calls the normal services with the logged-in user, so the assistant can never see other people's projects. Each question costs a small amount of API usage.

### Development mode (hot reload)

```bash
# 1. Start the infrastructure only
docker compose up postgres redis localstack

# 2. Backend (Java 21 + Maven)
cd backend
mvn spring-boot:run

# 3. Frontend (Node 20)
cd frontend
npm install
npm start          # http://localhost:4200, /api is proxied to :8080
```

### Tests

```bash
cd backend
mvn test           # needs Docker running (Testcontainers starts PostgreSQL)
```

The integration tests cover authentication, access control (non-members can't see a project, only owners can delete), validation errors, stats, and the full notification flow.

## Continuous integration

GitHub Actions (`.github/workflows/ci.yml`) runs on every push and pull request:

1. **Backend**: `mvn verify` on Java 21 (Testcontainers starts PostgreSQL on the runner)
2. **Frontend**: `npm run build` on Node 20
3. **Docker**: builds the backend and frontend images (not pushed anywhere)
4. **Slack**: posts the result of each job to a Slack channel

To get the Slack messages, create a Slack [incoming webhook](https://api.slack.com/messaging/webhooks) and save its URL as a repository secret named `SLACK_WEBHOOK_URL` (*Settings → Secrets and variables → Actions*). Without the secret the pipeline still runs and just skips the notification.

## API overview

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Create an account, returns a JWT |
| POST | `/api/auth/login` | Log in, returns a JWT |
| GET | `/api/projects` | Projects I own or am a member of |
| POST | `/api/projects` | Create a project |
| POST | `/api/projects/{id}/members` | Invite a member by email (owner only) |
| GET | `/api/projects/{id}/stats` | Task counts per status (cached) |
| GET / POST | `/api/projects/{id}/tasks` | List / create tasks |
| PUT | `/api/tasks/{id}` | Update a task |
| PATCH | `/api/tasks/{id}/status` | Move a task to another column |
| GET | `/api/notifications` | My latest notifications |
| POST | `/api/chat` | Ask the chat assistant about my projects |

Full, interactive documentation is available in Swagger UI.

## Project structure

```
backend/src/main/java/com/chaymae/taskmanager
├── auth/           register, login, current user
├── security/       JWT config, token service
├── project/        projects and members
├── task/           tasks, stats (Redis cache)
├── event/          activity events, SQS publisher and listener
├── notification/   notifications API
├── chat/           chat assistant (Claude + read-only tools)
├── config/         cache and OpenAPI config
└── common/         error handling (RFC 7807 problem details)

frontend/src/app
├── core/           API + auth services, JWT interceptor, guard
├── pages/          login, register, projects, Kanban board
└── shared/         notifications menu, task dialog
```

## Roadmap

- [ ] Replace local JWT login with **AWS Cognito** (the API is already a standard OAuth2 resource server: only the `JwtDecoder` changes)
- [ ] Deploy to AWS (ECS Fargate or EC2, RDS PostgreSQL, ElastiCache Redis, SQS)
- [x] CI pipeline (GitHub Actions: build, test, Docker image, Slack notifications)
- [ ] Real-time updates with WebSockets

## Author

**Chaymae Rahou**: Java / Spring Boot and Angular engineer.
