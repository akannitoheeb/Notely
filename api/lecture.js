// Vercel serverless function: keeps API keys secret. Tries Gemini first, then Groq as backup.
// Environment variables to set in Vercel: GEMINI_API_KEY, GROQ_API_KEY
// Optional: GEMINI_MODEL, GROQ_MODEL

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });

  let prompt = "";
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    prompt = (body && body.prompt) || "";
  } catch (e) {}
  if (!prompt || prompt.length > 12000) return res.status(400).json({ error: "Bad or too long prompt" });

  const errors = [];

  // 1) Gemini
  if (process.env.GEMINI_API_KEY) {
    try {
      const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
          signal: AbortSignal.timeout(19000),
        }
      );
      const d = await r.json();
      const text = (d.candidates?.[0]?.content?.parts || []).map((p) => p.text).join("");
      if (r.ok && text) return res.status(200).json({ text, provider: "gemini" });
      errors.push("gemini: " + (d.error?.message || r.status));
    } catch (e) { errors.push("gemini: " + e.message); }
  }

  // 2) Groq (backup)
  if (process.env.GROQ_API_KEY) {
    try {
      const model = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + process.env.GROQ_API_KEY },
        body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }] }),
        signal: AbortSignal.timeout(9000),
      });
      const d = await r.json();
      const text = d.choices?.[0]?.message?.content || "";
      if (r.ok && text) return res.status(200).json({ text, provider: "groq" });
      errors.push("groq: " + (d.error?.message || r.status));
    } catch (e) { errors.push("groq: " + e.message); }
  }

  return res.status(502).json({ error: "All AI providers failed", details: errors });
};
