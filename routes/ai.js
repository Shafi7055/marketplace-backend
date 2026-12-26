import { Router } from "express";
import Product from "../models/Product.js";

const router = Router();

function localCatalogReply(message, products, hasKey = false) {
  const lower = message.toLowerCase();
  const matched = products.filter(p =>
    lower.includes(p.name.toLowerCase()) ||
    lower.includes(p.category.toLowerCase()) ||
    (lower.includes("offer") || lower.includes("discount")) && p.discountedPrice && p.discountedPrice < p.price
  );

  const keyHint = hasKey ? "" : "\n\n(Tip: Set GEMINI_API_KEY on the server for full conversational Gemini AI replies.)";

  if (lower.includes("weekly") || lower.includes("list") || lower.includes("essentials")) {
    const staples = products.filter(p => p.stock > 0).slice(0, 6)
      .map(p => `- ${p.name} (${p.unit}) — ৳${p.discountedPrice || p.price}`)
      .join("\n");
    return `Here is a starter weekly grocery list from our current catalog:\n${staples}\n\nLet me know your household size or meal preferences and I can refine it!`;
  }

  if (matched.length) {
    const lines = matched.slice(0, 5).map(p => {
      const price = p.discountedPrice && p.discountedPrice < p.price
        ? `৳${p.discountedPrice} (was ৳${p.price})`
        : `৳${p.price}`;
      const status = p.stock > 0 ? `${p.stock} in stock` : "currently out of stock";
      return `- ${p.name} [${p.category}, ${p.unit}] — ${price}, ${status}`;
    }).join("\n");
    return `Here are matching items from GreenBasket right now:\n${lines}${keyHint}`;
  }

  const featured = products.filter(p => p.stock > 0).slice(0, 4).map(p => `${p.name} (${p.unit})`).join(", ");
  return `I'm GreenBasket's grocery assistant! I can help with weekly shopping lists, meal ingredients, product units, and alternatives. Popular in-stock items right now include: ${featured || "check the Shop page for live inventory"}.${keyHint}`;
}

router.post("/chat", async (req, res) => {
  const message = String(req.body.message || "").trim();
  if (!message) return res.status(400).json({ message: "Message is required" });

  let products = [];
  try {
    products = await Product.find().populate("store", "name").limit(40).lean();
  } catch {
    products = [];
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.json({ reply: localCatalogReply(message, products), source: "catalog-fallback" });
  }

  const catalogContext = products.map(p => {
    const price = p.discountedPrice && p.discountedPrice < p.price
      ? `৳${p.discountedPrice} (regular ৳${p.price})`
      : `৳${p.price}`;
    return `• ${p.name} | Category: ${p.category} | Unit: ${p.unit} | Price: ${price} | Stock: ${p.stock} | Store: ${p.store?.name || "GreenBasket"}`;
  }).join("\n");

  const systemPrompt = [
    "You are GreenBasket's smart grocery shopping assistant for customers in Bangladesh (currency: BDT / ৳).",
    "Help with grocery questions, meal-based ingredient lists, weekly shopping lists, product units & quantities, and suggest alternatives when an item is out of stock (stock = 0).",
    "Prioritize recommending relevant products from the live catalog below. Keep responses concise, friendly, and formatted with short bullet points.",
    "If a user asks about something unrelated to groceries/cooking/shopping, politely steer back to grocery shopping.",
    "",
    "Live GreenBasket Catalog:",
    catalogContext || "(No products currently loaded)"
  ].join("\n");

  const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: message }] }]
        })
      }
    );
    const data = await response.json();
    if (response.status === 429) {
      return res.status(429).json({ message: "AI assistant reached its rate limit. Please try again in a moment." });
    }
    if (response.status === 503) {
      return res.json({
        reply: `${localCatalogReply(message, products, true)}\n\n(Gemini is temporarily busy, so I shared live catalog matches instead.)`,
        source: "catalog-fallback"
      });
    }
    if (!response.ok) {
      return res.status(response.status).json({ message: data.error?.message || "AI provider error" });
    }
    res.json({
      reply: data.candidates?.[0]?.content?.parts?.[0]?.text || "I could not generate a response right now.",
      source: "gemini"
    });
  } catch {
    res.json({
      reply: `${localCatalogReply(message, products, true)}\n\n(Gemini did not respond in time, so I shared live catalog matches instead.)`,
      source: "catalog-fallback"
    });
  }
});

export default router;
