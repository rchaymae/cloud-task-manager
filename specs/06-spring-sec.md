# Spec — spring-sec

**Repo:** rchaymae/spring-sec (private) · **Local path:** /home/user/spring-sec

## Purpose
Learning project for Spring Security with JWT: users register (BCrypt-hashed password), log in to receive a JWT, and call protected endpoints with `Authorization: Bearer <token>`.

## Stack
Java 21, Spring Boot 4.0.3, Spring Security, JPA + PostgreSQL (`testo` db, postgres/0000), JJWT 0.13.0, Lombok, Dockerfile. Package `com.testo.spring_sec`.

## Endpoints
| Method | Path | Access | Behaviour |
|---|---|---|---|
| POST | /api/register | public | `{username, userpassword}` → saved user (password hashed) |
| POST | /api/login | public | `{username, userpassword}` → JWT string; bad credentials → 401 |
| GET | /api/hello | JWT | "hello User" |
| GET | /api/about | JWT | "about User" |
| GET | /api/csrf-token | JWT | CSRF token (CSRF is disabled; may return null — acceptable or remove) |

## Known defects (from code reading)
- `JwtFilter` is not a Spring bean (`@Component` missing) yet is `@Autowired` into `SecurityConfig` → context likely fails to start.
- `JwtService.extractUsername()` returns `null` and `validateToken()` always returns `true` → JWTs are never actually parsed/validated. Implement: parse claims with the signing key, extract subject, validate subject matches and token not expired; invalid/expired/garbage tokens → 401 (not 500).
- `User.userid` has no `@GeneratedValue` → registering two users collides on id 0. Add identity generation.
- Wrong password on `/api/login` should return 401, not a 403/500 stack trace.
- `formLogin` combined with stateless JWT is confusing; for an API return 401 for unauthenticated requests (entry point) instead of redirecting to a login page.
- Registered user's hashed password is returned in the response — hide it (WRITE_ONLY).
- Token lifetime is 3 minutes and the key is regenerated per start — acceptable for a demo, document it.

## How to run here
PostgreSQL on localhost:5432; database `springsec` exists (use `--spring.datasource.url=jdbc:postgresql://localhost:5432/springsec` at runtime; `ddl-auto` may need `update` — add `spring.jpa.hibernate.ddl-auto=update` to properties if no schema exists). Port: `--server.port=8104`.

## Acceptance criteria
- Builds; `mvn test` passes; app starts.
- curl: register two users (distinct ids), login → token; `/api/hello` with token → 200; without token → 401; with tampered token → 401; wrong password → 401.
