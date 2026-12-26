import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { allowedOrigins } from "./config/env.js";
import { isDatabaseConnected } from "./config/db.js";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware.js";

import authRoute from "./modules/auth/auth.route.js";
import productsRoute from "./modules/products/products.route.js";
import ordersRoute from "./modules/orders/orders.route.js";
import dashboardRoute from "./modules/dashboard/dashboard.route.js";
import aiRoute from "./modules/ai/ai.route.js";
import adminRoute from "./modules/admin/admin.route.js";
import paymentsRoute from "./modules/payments/payments.route.js";
import { paymentsController } from "./modules/payments/payments.controller.js";
import uploadsRoute from "./modules/uploads/uploads.route.js";

const app = express();

app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) callback(null, true);
    else callback(new Error("Origin not allowed"));
  },
  credentials: true
}));

// Raw body must run before express.json() for Stripe signature verification
app.post("/api/payments/webhook", express.raw({ type: "application/json" }), paymentsController.webhook);

app.use(express.json({ limit: "2mb" }));
app.use(morgan("dev"));

// Feature module routes
app.use("/api/auth", authRoute);
app.use("/api/products", productsRoute);
app.use("/api/orders", ordersRoute);
app.use("/api/dashboard", dashboardRoute);
app.use("/api/ai", aiRoute);
app.use("/api/admin", adminRoute);
app.use("/api/payments", paymentsRoute);
app.use("/api/uploads", uploadsRoute);

app.get("/api/health", (_req, res) =>
  res.json({
    status: "ok",
    database: isDatabaseConnected() ? "connected" : "unavailable"
  })
);

app.use("/api", notFoundHandler);
app.use(errorHandler);

export default app;
