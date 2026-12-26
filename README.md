# GreenBasket — Backend API

**Purpose:** Express.js and MongoDB REST API powering **GreenBasket**, a smart grocery marketplace and delivery platform connecting customers, store managers, and administrators.

**Live URL:** _Add your deployed API URL here (e.g., https://your-api.onrender.com)_

## Key Features

- **Custom JWT Auth & Google Sign-In:** Role-based access control (`customer`, `manager`, `admin`), registration with password validation, auto store creation for new Store Managers, and profile updates.
- **Advanced Product Search & Filtering:** MongoDB aggregation pipeline supporting keyword search, category, min/max price, in-stock toggle, discounted-only filter, sorting, and pagination.
- **Server-Verified Orders & Stock Management:** Recalculates subtotal, discount savings, delivery charge (free over ৳1,000), and final payable total from live DB prices; decrements/restores stock automatically.
- **Stripe Checkout & Webhook Integration:** Creates checkout sessions, verifies sessions on return, and updates `paymentStatus`, `transactionId`, and `paidAt` timestamps via webhook.
- **MongoDB Aggregation Analytics:** Role-specific dashboards (`admin`, `manager`, `customer`) return live statistics plus chart datasets (`ordersByStatus`, `revenueByDay`, `stockBreakdown`).
- **AI Grocery Shopping Assistant:** Google Gemini integration enriched with the live product catalog (with catalog-aware fallback when `GEMINI_API_KEY` is absent).
- **Image Uploads:** Multer + ImgBB upload endpoint for store managers and admins.

## Setup

1. Copy `.env.example` to `.env` and fill in your credentials.
2. Run `npm install`.
3. Run `npm run seed` to populate demo users, store, products, and sample orders.
4. Run `npm run dev` (starts on `http://localhost:8011`).

## Environment Variables

- `PORT`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_URL`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- `GEMINI_API_KEY` (optional `GEMINI_MODEL`, defaults to `gemini-2.0-flash`)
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
