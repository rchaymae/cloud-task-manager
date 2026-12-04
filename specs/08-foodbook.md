# Spec — foodBook

**Repo:** rchaymae/foodBook · **Local path:** /home/user/foodbook

## Purpose
Early-stage "FoodBook" app (food/recipe social app, by name). Current state:
- `foodbook-backend/foodbook`: empty Spring Boot 3.5.4 skeleton (Java 21; web, data-jpa, security, validation, MySQL connector). Only `FoodbookApplication.java`; `application.properties` has only the app name. A stray `bin/` folder with compiled `.class` files is committed.
- `foodbook-frontend`: Angular 20 + Bootstrap 5; app shows a title "FoodBook" and a `Roles` component that displays a hard-coded user profile (name, id, email, password, language) with two-way binding demos (input, language select FR/AR/EG) and a "Request" button that shows an alert.

## Expected behaviour (keep scope minimal; do not invent product features)
1. **Backend starts**: today it fails because there's no datasource (MySQL connector but no URL). Make it start out of the box for local dev — e.g. add H2 (runtime) for a default/dev profile and keep MySQL configurable via env vars (`DB_URL`, `DB_USER`, `DB_PASSWORD`), and expose a simple `GET /api/health` (or actuator health) that returns 200. Security: permit the health endpoint; keep the rest secured by default.
2. Remove committed build output `foodbook-backend/foodbook/bin/` and ignore it.
3. **Frontend builds and runs**: `npm install`, `npx ng build`, `npx ng test --watch=false --browsers=ChromeHeadless` (or skip if Karma can't find Chrome — use CHROME_BIN=/opt/pw-browsers/chromium… path if present), and the page renders: title, profile values, input binding updates the name, language select updates the language, Request button shows the alert. Bootstrap CSS must load (README says it's added in angular.json styles — verify).
4. Security note: the Roles component hard-codes a plaintext password and a real email address and displays the password on screen. Replace the displayed password with a masked value / placeholder data (do not show passwords in UI). Keep the rest of the demo intact.

## How to run here
No MySQL server here — use the H2/dev default. Backend port `--server.port=8107`; frontend `npx ng serve --port 4207`.

## Acceptance criteria
- `mvn test` passes and backend starts; health endpoint 200.
- Frontend builds, unit tests pass (or documented why not runnable), page renders correctly in Playwright with no console errors.
