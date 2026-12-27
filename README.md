# GreenBasket Backend API

The REST API for GreenBasket, a role-based grocery marketplace. It serves the storefront and dashboards, validates orders against current catalog data, and provides integrations for Stripe Checkout, Gemini, Google Sign-In, and ImgBB.

| Service | URL |
| --- | --- |
| Live API | [greenbasket-api-ao3v.onrender.com](https://greenbasket-api-ao3v.onrender.com/api) |
| Health check | [greenbasket-api-ao3v.onrender.com/api/health](https://greenbasket-api-ao3v.onrender.com/api/health) |
| Frontend | [marketplace-frontend-c874.vercel.app](https://marketplace-frontend-c874.vercel.app/) |

## Capabilities

- **Authentication and access control:** JWT sessions, email/password registration, Google Sign-In, and customer, manager, and administrator roles.
- **Catalog:** Search, category and price filters, stock and discount filters, sorting, pagination, and role-protected product management.
- **Orders:** Server-side price and stock validation, order creation, stock updates, cancellation, and status management.
- **Stripe Checkout:** Creates hosted Checkout sessions and provides session verification and webhook handling.
- **Analytics:** MongoDB aggregation-backed dashboards for customers, store managers, and administrators.
- **Grocery assistant:** Gemini responses grounded in the current product catalog, with catalog-based responses when no Gemini key is configured.
- **Image uploads:** Validated image uploads through ImgBB for authorized store managers and administrators.

## Architecture

The API uses a modular layered structure: routes → controllers → services → repositories.

```text
src/
├── app.js
├── server.js
├── config/          # Environment and database configuration
├── middleware/      # Authentication, uploads, and error handling
├── models/          # User, Store, Product, and Order schemas
├── utils/
└── modules/
    ├── admin/
    ├── ai/
    ├── auth/
    ├── dashboard/
    ├── orders/
    ├── payments/
    ├── products/
    └── uploads/
```

## Run Locally

```bash
npm install
```

Create a `.env` file based on `.env.example`. At minimum, configure a persistent MongoDB connection and a strong JWT signing secret:

```dotenv
PORT=8011
MONGODB_URI=your-mongodb-connection-string
JWT_SECRET=your-long-random-secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:3000
```

Start the development server:

```bash
npm run dev
```

The API is available at `http://localhost:8011/api`; check `http://localhost:8011/api/health` for service status.

If `MONGODB_URI` is omitted, local development starts an in-memory MongoDB and seeds demo data. That data is temporary and is not suitable for deployment.

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the API with Node's watch mode. |
| `npm start` | Start the API. |
| `npm run seed` | Seed the configured database with demo data. |

## Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | No | HTTP port; defaults to `8011`. |
| `MONGODB_URI` | For persistent data | MongoDB connection string. Without it, local development uses temporary in-memory data. |
| `JWT_SECRET` | Yes | Secret used to sign authentication tokens. |
| `JWT_EXPIRES_IN` | No | Token lifetime; defaults to `7d`. |
| `CLIENT_URL` | Yes in deployment | Frontend origin allowed by CORS and used for Stripe return URLs. |
| `GOOGLE_CLIENT_ID` | For Google Sign-In | Validates the audience of Google sign-in credentials. |
| `GEMINI_API_KEY` | Optional | Enables conversational Gemini replies. |
| `GEMINI_MODEL` | No | Gemini model name; defaults to `gemini-3.8-flash`. |
| `STRIPE_SECRET_KEY` | For Stripe Checkout | Server-side Stripe key. Keep it out of source control and frontend variables. |
| `STRIPE_WEBHOOK_SECRET` | For Stripe webhooks | Secret used to verify Stripe webhook signatures. |
| `IMGBB_API_KEY` | For image uploads | ImgBB key used by the image upload integration. |

Never commit `.env` files or credentials. Configure production secrets through the hosting provider's environment settings.

## API Overview

All routes are prefixed with `/api`.

| Route | Purpose |
| --- | --- |
| `/health` | API and database health. |
| `/auth` | Registration, login, Google Sign-In, current user, and profile updates. |
| `/products` | Product catalog, details, and authorized product management. |
| `/orders` | Order creation, order history, order status, and cancellation. |
| `/payments` | Stripe Checkout session creation, session verification, and webhook endpoint. |
| `/dashboard` | Role-specific dashboard statistics and chart data. |
| `/admin` | Manager administration, stores, and payment transactions. |
| `/ai/chat` | Grocery assistant chat. |
| `/uploads/image` | Authorized image upload. |

## Deployment

The service is configured for Render through [`render.yaml`](./render.yaml).

1. Deploy the backend repository to Render.
2. Configure a persistent `MONGODB_URI`, `CLIENT_URL`, and secure `JWT_SECRET`.
3. Add integration keys in Render settings only for features you enable.
4. Set the frontend's `VITE_API_URL` to the deployed API URL followed by `/api`.
5. Confirm the health endpoint reports a connected database.

## Related Repository

- [GreenBasket frontend](https://github.com/Shafi7055/marketplace-frontend)
