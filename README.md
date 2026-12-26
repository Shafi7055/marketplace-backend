# GreenBasket — Backend API

**Purpose:** Express.js and MongoDB REST API powering **GreenBasket**, organized using a clean **modular layered architecture** (`route → controller → service → repository`).

**Live URL:** _Add your deployed API URL here (e.g., https://your-api.onrender.com)_

## Architecture

```text
server.js                     # Thin entry shim -> src/server.js
seed.js                       # Database seed script
src/
├── app.js                    # Express app, middleware, module route mounting
├── server.js                 # Database connection, server listen, graceful shutdown
├── config/
│   ├── env.js                # Centralized environment config & CORS origins
│   └── db.js                 # MongoDB / In-memory MongoDB connection helpers
├── middleware/
│   ├── auth.middleware.js    # JWT authentication & role authorization
│   ├── error.middleware.js   # 404 & centralized error handlers
│   └── upload.middleware.js  # Multer memory upload validator
├── utils/
│   ├── apiError.js           # Custom HTTP error class
│   ├── asyncHandler.js       # Async Express route wrapper
│   └── jwt.js                # JWT sign/verify helpers
├── models/
│   ├── User.js
│   ├── Store.js
│   ├── Product.js
│   └── Order.js
└── modules/
    ├── auth/       (auth.route, auth.controller, auth.service, auth.repository)
    ├── products/   (products.route, products.controller, products.service, products.repository)
    ├── orders/     (orders.route, orders.controller, orders.service, orders.repository)
    ├── payments/   (payments.route, payments.controller, payments.service, payments.repository)
    ├── dashboard/  (dashboard.route, dashboard.controller, dashboard.service, dashboard.repository)
    ├── admin/      (admin.route, admin.controller, admin.service, admin.repository)
    ├── ai/         (ai.route, ai.controller, ai.service, ai.repository)
    └── uploads/    (uploads.route, uploads.controller, uploads.service, uploads.repository)
```

## Key Features

- **Custom JWT Auth & Google Sign-In:** Role-based access control (`customer`, `manager`, `admin`), registration with password validation, auto store creation for new Store Managers, and profile updates.
- **Advanced Product Search & Filtering:** MongoDB aggregation pipeline supporting keyword search, category, min/max price, in-stock toggle, discounted-only filter, sorting, and pagination.
- **Server-Verified Orders & Stock Management:** Recalculates subtotal, discount savings, delivery charge (free over ৳1,000), and final payable total from live DB prices; decrements/restores stock automatically.
- **Stripe Checkout & Webhook Integration:** Creates checkout sessions, verifies sessions on return, and updates `paymentStatus`, `transactionId`, and `paidAt` timestamps via webhook.
- **MongoDB Aggregation Analytics:** Role-specific dashboards (`admin`, `manager`, `customer`) return live statistics plus chart datasets (`ordersByStatus`, `revenueByDay`, `stockBreakdown`).
- **AI Grocery Shopping Assistant:** Google Gemini integration (`gemini-3.8-flash` default) enriched with the live product catalog, with timeout & busy catalog-aware fallback.
- **Image Uploads:** Multer + ImgBB upload endpoint for store managers and admins.

## Setup

1. Copy `.env.example` to `.env` and fill in your credentials.
2. Run `npm install`.
3. Run `npm run seed` to populate demo users, store, products, and sample orders.
4. Run `npm run dev` (starts on `http://localhost:8011`).

## Deployment

1. Import `Shafi7055/marketplace-backend` into Render as a Blueprint. The root `render.yaml` configures the Node web service and `/api/health` check.
2. Provide `MONGODB_URI` for a persistent MongoDB deployment and `CLIENT_URL` for the Vercel frontend origin (no trailing slash). Render generates `JWT_SECRET`.
3. Add optional integrations such as `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `IMGBB_API_KEY`, and `GEMINI_API_KEY` in the Render dashboard's environment settings. Never commit production credentials.
4. Copy the Render service URL, append `/api`, and set it as `VITE_API_URL` in the Vercel frontend project. Redeploy the frontend, then update Render's `CLIENT_URL` to the final Vercel origin.

## Environment Variables

- `PORT`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_URL`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- `GEMINI_API_KEY` (optional `GEMINI_MODEL`, defaults to `gemini-3.8-flash`)
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
- `IMGBB_API_KEY`

## npm Packages Used

- `express`, `mongoose`, `mongodb-memory-server`
- `bcryptjs`, `jsonwebtoken`
- `cors`, `helmet`, `morgan`, `dotenv`
- `multer`, `stripe`

## Main API Routes

- `/api/auth` — register, login, google, forgot-password, me, profile
- `/api/products` — list/filter/paginate, details, manager/mine, CRUD
- `/api/orders` — create, mine, status update, cancel, fail/cancel payment
- `/api/payments` — checkout-session, verify-session, webhook
- `/api/dashboard` — admin, manager, customer aggregation analytics
- `/api/admin` — managers list/toggle, transactions (filterable), stores
- `/api/ai/chat` — Gemini grocery assistant
- `/api/uploads/image` — ImgBB image upload
- `/api/health` — service and database status
