import { Router } from "express";
import Stripe from "stripe";
import Order from "../models/Order.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = Router();

const getStripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("STRIPE_SECRET_KEY is not configured on the server");
  return new Stripe(process.env.STRIPE_SECRET_KEY);
};

router.post("/checkout-session", authenticate, authorize("customer"), async (req, res, next) => {
  try {
    const { orderId } = req.body;
    const order = await Order.findOne({ _id: orderId, customer: req.user._id });
    if (!order) return res.status(404).json({ message: "Order not found" });
    if (!order.total || order.total < 1) return res.status(400).json({ message: "Invalid order total" });

    const clientUrl = (process.env.CLIENT_URL || "http://localhost:3000").replace(/\/$/, "");
    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      customer_email: req.user.email,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: "bdt",
          unit_amount: Math.round(order.total * 100),
          product_data: { name: `GreenBasket order ${order.orderNumber}` }
        }
      }],
      metadata: { orderId: String(order._id), userId: String(req.user._id) },
      success_url: `${clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${clientUrl}/payment/cancel?order_id=${order._id}`
    });
    res.json({ url: session.url, sessionId: session.id });
  } catch (error) { next(error); }
});

router.get("/verify-session", authenticate, authorize("customer"), async (req, res, next) => {
  try {
    const sessionId = String(req.query.session_id || "").trim();
    if (!sessionId) return res.status(400).json({ message: "session_id is required" });
    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    const orderId = session.metadata?.orderId;
    if (!orderId) return res.status(404).json({ message: "Associated order not found" });

    const order = await Order.findOne({ _id: orderId, customer: req.user._id });
    if (!order) return res.status(404).json({ message: "Order not found" });

    if (session.payment_status === "paid" && order.paymentStatus !== "Paid") {
      order.paymentStatus = "Paid";
      order.paymentMethod = "stripe";
      order.transactionId = String(session.payment_intent || session.id);
      order.paidAt = new Date();
      await order.save();
    }
    res.json({ order, paymentStatus: order.paymentStatus });
  } catch (error) { next(error); }
});

export async function webhookHandler(req, res) {
  let stripe;
  try { stripe = getStripe(); } catch (err) { return res.status(503).send(err.message); }
  const signature = req.headers["stripe-signature"];
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, signature, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (error) {
    return res.status(400).send(`Webhook Error: ${error.message}`);
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const order = await Order.findById(session.metadata?.orderId);
    if (order) {
      order.paymentStatus = "Paid";
      order.paymentMethod = "stripe";
      order.transactionId = String(session.payment_intent || session.id);
      order.paidAt = new Date();
      await order.save();
    }
  }
  res.json({ received: true });
}

export default router;
