import Stripe from "stripe";
import { env } from "../../config/env.js";
import { ApiError } from "../../utils/apiError.js";
import { paymentsRepository } from "./payments.repository.js";

function getStripe() {
  if (!env.stripeSecretKey) throw new ApiError(503, "STRIPE_SECRET_KEY is not configured on the server");
  return new Stripe(env.stripeSecretKey);
}

export const paymentsService = {
  async createCheckoutSession(user, orderId) {
    const order = await paymentsRepository.findOrderByIdAndCustomer(orderId, user._id);
    if (!order) throw new ApiError(404, "Order not found");
    if (!order.total || order.total < 1) throw new ApiError(400, "Invalid order total");

    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      customer_email: user.email,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: "bdt",
          unit_amount: Math.round(order.total * 100),
          product_data: { name: `GreenBasket order ${order.orderNumber}` }
        }
      }],
      metadata: { orderId: String(order._id), userId: String(user._id) },
      success_url: `${env.clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.clientUrl}/payment/cancel?order_id=${order._id}`
    });

    if (!session.url) {
      throw new ApiError(502, "Stripe did not return a hosted checkout URL");
    }

    return { url: session.url, sessionId: session.id };
  },

  async verifySession(userId, sessionIdParam) {
    const sessionId = String(sessionIdParam || "").trim();
    if (!sessionId) throw new ApiError(400, "session_id is required");

    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    const orderId = session.metadata?.orderId;
    if (!orderId) throw new ApiError(404, "Associated order not found");

    const order = await paymentsRepository.findOrderByIdAndCustomer(orderId, userId);
    if (!order) throw new ApiError(404, "Order not found");

    if (session.payment_status === "paid" && order.paymentStatus !== "Paid") {
      order.paymentStatus = "Paid";
      order.paymentMethod = "stripe";
      order.transactionId = String(session.payment_intent || session.id);
      order.paidAt = new Date();
      await paymentsRepository.saveOrder(order);
    }

    return { order, paymentStatus: order.paymentStatus };
  },

  async handleWebhook(rawBody, signature) {
    const stripe = getStripe();
    let event;
    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, env.stripeWebhookSecret);
    } catch (error) {
      throw new ApiError(400, `Webhook Error: ${error.message}`);
    }

    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      const order = await paymentsRepository.findOrderById(session.metadata?.orderId);
      if (order) {
        order.paymentStatus = "Paid";
        order.paymentMethod = "stripe";
        order.transactionId = String(session.payment_intent || session.id);
        order.paidAt = new Date();
        await paymentsRepository.saveOrder(order);
      }
    }

    return { received: true };
  }
};
