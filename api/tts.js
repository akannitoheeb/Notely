// Vercel serverless function: turns text into natural speech with Gemini TTS.
// Uses the same GEMINI_API_KEY. Optional env var: GEMINI_TTS_MODEL

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: "No GEMINI_API_KEY set" });

  let body = req.body;
  try { if (typeof body === "string") body = JSON.parse(body); } catch (e) { body = {}; }
  const text = (body && body.text) || "";
  const voice = /^[A-Za-z]{2,20}$/.test((body && body.voice) || "") ? body.voice : "Kore";
  const pace = String((body && body.pace) || "at a relaxed, unhurried pace").slice(0, 60);
  if (!text || text.length > 1800) return res.status(400).json({ error: "Bad or too long text" });

  const model = process.env.GEMINI_TTS_MODEL || "gemini-3.1-flash-tts-preview";
  const prompt = `Say this as a warm, friendly university lecturer, ${pace}, with natural pauses between sentences:\n\n${text}`;

  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
        },
      }),
    });
    const d = await r.json();
    const part = (d.candidates?.[0]?.content?.parts || []).find((p) => p.inlineData);
    if (!r.ok || !part) return res.status(502).json({ error: d.error?.message || "No audio returned (status " + r.status + ")" });
    const m = /rate=(\d+)/.exec(part.inlineData.mimeType || "");
    return res.status(200).json({ audio: part.inlineData.data, rate: m ? parseInt(m[1]) : 24000 });
  } catch (e) {
    return res.status(502).json({ error: e.message });
  }
};
