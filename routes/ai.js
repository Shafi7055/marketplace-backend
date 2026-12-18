import { Router } from "express";
const router = Router();

router.post("/chat", async (req, res) => {
  const message = String(req.body.message || "").trim();
  if (!message) return res.status(400).json({ message: "Message is required" });
  if (!process.env.GEMINI_API_KEY) return res.json({ reply: "I can help with grocery planning. Tell me meals, dietary needs, budget, or weekly shopping items, and I’ll suggest a list." });
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: "You are GreenBasket's helpful grocery shopping assistant. Give concise, practical grocery recommendations." }] }, contents: [{ role: "user", parts: [{ text: message }] }] })
    });
    const data = await response.json();
    if (!response.ok) return res.status(response.status).json({ message: data.error?.message || "AI provider error" });
    res.json({ reply: data.candidates?.[0]?.content?.parts?.[0]?.text || "I could not generate a response." });
  } catch { res.status(503).json({ message: "AI service unavailable" }); }
});
export default router;
