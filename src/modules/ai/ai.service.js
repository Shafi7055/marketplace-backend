import { env } from "../../config/env.js";
import { ApiError } from "../../utils/apiError.js";
import { aiRepository } from "./ai.repository.js";

function localCatalogReply(message, products, hasKey = false) {
  const lower = message.toLowerCase();
  const matched = products.filter(p =>
    lower.includes(p.name.toLowerCase()) ||
    lower.includes(p.category.toLowerCase()) ||
    ((lower.includes("offer") || lower.includes("discount")) && p.discountedPrice && p.discountedPrice < p.price)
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

export const aiService = {
  async chat(rawMessage) {
    const message = String(rawMessage || "").trim();
    if (!message) throw new ApiError(400, "Message is required");

    let products = [];
    try {
      products = await aiRepository.getCatalogSnapshot(40);
    } catch {
      products = [];
    }

    if (!env.geminiApiKey) {
      return { reply: localCatalogReply(message, products, false), source: "catalog-fallback" };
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

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${env.geminiModel}:generateContent?key=${env.geminiApiKey}`,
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
        throw new ApiError(429, "AI assistant reached its rate limit. Please try again in a moment.");
      }
      if (response.status === 503) {
        return {
          reply: `${localCatalogReply(message, products, true)}\n\n(Gemini is temporarily busy, so I shared live catalog matches instead.)`,
          source: "catalog-fallback"
        };
      }
      if (!response.ok) {
        throw new ApiError(response.status, data.error?.message || "AI provider error");
      }

      return {
        reply: data.candidates?.[0]?.content?.parts?.[0]?.text || "I could not generate a response right now.",
        source: "gemini"
      };
    } catch (err) {
      if (err instanceof ApiError) throw err;
      return {
        reply: `${localCatalogReply(message, products, true)}\n\n(Gemini did not respond in time, so I shared live catalog matches instead.)`,
        source: "catalog-fallback"
      };
    }
  }
};
