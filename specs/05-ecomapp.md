# Spec — ecomApp

**Repo:** rchaymae/ecomApp · **Local path:** /home/user/ecomapp

## Purpose
Mini e-commerce app: browse a product catalog (seeded women's t-shirts), cart, checkout to orders; JWT auth with USER/ADMIN roles; admin manages products.

## Stack
- Backend: Spring Boot 3.3.3, Java 17 (runs on 21), Spring Security + JJWT 0.12.6, JPA on H2 in-memory (`MODE=PostgreSQL`), H2 console. Package `com.example.ecom` (auth, products, orders, security, config, api).
- Frontend: React 19 + Vite + TypeScript, React Router, Axios, Tailwind; Auth and Cart contexts; pages: Products, Login, Register, Orders, AdminProducts; ProtectedRoute/AdminRoute; CartDrawer.

## Functional requirements
- `POST /api/auth/register` & `/login` `{email,password}` → `{accessToken, tokenType}`; password ≥ 6 chars.
- Admin seeded: admin@demo.com / admin123.
- `GET /api/products`, `GET /api/products/{id}` public; `POST/PUT/DELETE /api/products` ADMIN only (403 for USER, 401 anonymous).
- `GET/POST /api/orders` authenticated; user sees only own orders; order total computed server-side from product prices.
- CORS allows the Vite dev origin.
- Frontend: catalog, add to cart, checkout creates order, orders page lists them, admin CRUD page, login/logout, route guards.

## Known defects
- `README.md` contains unresolved git merge-conflict markers (`<<<<<<< HEAD` … `>>>>>>>`) — resolve, keeping the detailed content plus the one-line description.
- `backend/target/` (build output) is committed — remove from git and add to `.gitignore`.
- `.idea/` committed (optional cleanup: add to .gitignore; don't delete if unsure).

## How to run here
Backend `mvn spring-boot:run -Dspring-boot.run.arguments=--server.port=8103`; frontend `npm install && npm run build && npm run lint`, then `npx vite --port 5173` with API base pointed at 8103 (check `src/lib/api.ts`; do not commit local port changes unless making it configurable via `VITE_API_URL` with the old default).

## Acceptance criteria
- Backend builds/starts; curl flow: register, login, list products, user creates order, lists own orders, user gets 403 on product create, admin creates/updates/deletes product.
- Frontend `npm run build` and `npm run lint` pass; Playwright: login as admin, see products, add to cart, checkout, see order, no console errors.
