# GreenBasket Backend

Express and MongoDB API for the GreenBasket grocery marketplace.

## Setup

1. Copy `.env.example` to `.env`.
2. Configure `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, and optionally `GEMINI_API_KEY`.
3. Run `npm install`.
4. Run `npm run seed` to create demo accounts and products.
5. Run `npm run dev`.

The API starts on `http://localhost:8011` by default and is available at the `/api` routes.

## Environment

Keep real credentials in the local `.env` file. `.env` is ignored by Git; commit only placeholders and safe defaults in `.env.example`.

- `MONGODB_URI`: MongoDB or MongoDB Atlas connection string.
- `JWT_SECRET`: Secret used to sign and verify application JWTs.
- `JWT_EXPIRES_IN`: JWT lifetime, such as `7d`.
- `CLIENT_URL`: Allowed frontend origin.
- `GEMINI_API_KEY`: Optional key for the AI shopping assistant.

Never commit database passwords, OAuth secrets, or authentication secrets.

## API route groups

- `/api/auth`: registration, login, profile, and current-user endpoints.
- `/api/products`: catalog browsing and product management.
- `/api/orders`: checkout and order operations.
- `/api/dashboard`: role-specific marketplace summaries.
- `/api/admin`: administrative users, stores, and reporting.
- `/api/health`: service health check.

## Health check

`GET /api/health` reports whether the HTTP service is available and whether MongoDB is connected.
