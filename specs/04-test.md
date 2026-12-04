# Spec — test ("firttrueApp" chat backend)

**Repo:** rchaymae/test (private) · **Local path:** /home/user/test

## Purpose
Learning-project Spring Boot REST backend for a simple chat app: users register/login, create conversations, and post messages.

## Stack
Java 21, Spring Boot 4.1.0 (webmvc, data-jpa), PostgreSQL (`jdbc:postgresql://localhost:5432/testo`, postgres/0000), Lombok. Package `com.firttrueApp.test`.

## Endpoints (current)
| Method | Path | Behaviour |
|---|---|---|
| GET | /api/test/hello | returns "hello" |
| POST | /api/auth/register | body `{username, userpassword, firstname, lastname}` → saved User |
| POST | /api/auth/login | body `{username, userpassword}` → "Hello first last" or "Wrong Username or Password" |
| POST | /api/conv/new | body `{userId, createdAt}` → Conversation |
| GET | /api/conv/get/{id} | Conversation or 404 |
| POST | /api/chat | body `{conversationId, content, createdAt}` → saved Messages |

## Expected behaviour / known defects to fix
- **Login ignores the password** — it only looks up the username. Expected: wrong password → "Wrong Username or Password" (keep the same response contract).
- Passwords are stored and returned in plain text — at minimum don't return `userpassword` in responses (`@JsonProperty(access = WRITE_ONLY)`); hashing (e.g. BCrypt via spring-security-crypto) is welcome if the login check is updated accordingly.
- Repository ID types don't match entities (`ConversationRepo<Conversation, Long>` with `int convId`, `UserRepo<User, Integer>` with `Long id`, `ChatRepo<Messages, Long>` with `int id`) — align them.
- Registering a duplicate username should give a clear 409/400, not a 500.
- `createdAt` should default to now when omitted.

## How to run here
PostgreSQL is running on localhost:5432; database `testo` exists; postgres/0000 works. `mvn spring-boot:run -Dspring-boot.run.arguments=--server.port=8105`.

## Acceptance criteria
- Project compiles; `mvn test` (context loads) passes.
- App starts; curl every endpoint above: register, login OK, login wrong password rejected, duplicate user handled, conversation create/get/404, message create.
- Keep it a small learning project — minimal, focused changes.
