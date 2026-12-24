import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { seedDatabase } from "./seed.js";
import authRoutes from "./routes/auth.js";
import productRoutes from "./routes/products.js";
import orderRoutes from "./routes/orders.js";
import dashboardRoutes from "./routes/dashboard.js";
import aiRoutes from "./routes/ai.js";
import adminRoutes from "./routes/admin.js";
import paymentRoutes, { webhookHandler } from "./routes/payments.js";
import uploadRoutes from "./routes/uploads.js";

const app = express();
app.use(helmet());
const allowedOrigins = new Set([
  process.env.CLIENT_URL || "http://localhost:3000",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:3011",
  "http://127.0.0.1:3011"
]);
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) callback(null, true);
    else callback(new Error("Origin not allowed"));
  },
  credentials: true
}));
app.post("/api/payments/webhook", express.raw({ type: "application/json" }), webhookHandler);
app.use(express.json({ limit: "2mb" }));
app.use(morgan("dev"));

app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/uploads", uploadRoutes);

app.get("/api/health", (_req, res) => res.json({
  status: "ok",
  database: mongoose.connection.readyState === 1 ? "connected" : "unavailable"
}));
app.use("/api", (_req, res) => res.status(404).json({ message: "API route not found" }));
app.use((err, _req, res, _next) => res.status(err.status || 500).json({ message: err.message || "Server error" }));

const port = process.env.PORT || 8011;
let mongoServer;

async function connectDatabase() {
  if (process.env.MONGODB_URI) return mongoose.connect(process.env.MONGODB_URI);
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await seedDatabase();
}

connectDatabase()
  .then(() => app.listen(port, () => console.log(`GreenBasket API listening on ${port}`)))
  .catch(error => { console.error(error); process.exit(1); });

async function shutdown() {
  await mongoose.disconnect();
  await mongoServer?.stop();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
