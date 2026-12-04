// Vercel serverless function: free neural voices (Microsoft Edge "Read Aloud") with no API key and no daily quota.
// Needs package.json (msedge-tts). Returns an MP3 as base64.

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  let body = req.body;
  try { if (typeof body === "string") body = JSON.parse(body); } catch (e) { body = {}; }
  const text = (body && body.text) || "";
  const voice = /^[a-z]{2,3}-[A-Z]{2}-[A-Za-z]+Neural$/.test((body && body.voice) || "") ? body.voice : "en-NG-EzinneNeural";
  const rate = /^[+-]?\d{1,2}%$/.test((body && body.rate) || "") ? body.rate : "-10%";
  if (!text || text.length > 1800) return res.status(400).json({ error: "Bad or too long text" });

  let tts;
  try {
    const { MsEdgeTTS, OUTPUT_FORMAT } = await import("msedge-tts");
    tts = new MsEdgeTTS();
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = await tts.toStream(esc(text), { rate });
    const chunks = await new Promise((resolve, reject) => {
      const parts = [];
      const timer = setTimeout(() => reject(new Error("Voice service timed out")), 20000);
      audioStream.on("data", (d) => parts.push(d));
      audioStream.on("error", (e) => { clearTimeout(timer); reject(e); });
      audioStream.on("close", () => { clearTimeout(timer); resolve(parts); });
    });
    const buf = Buffer.concat(chunks);
    if (!buf.length) throw new Error("No audio returned");
    return res.status(200).json({ audio: buf.toString("base64"), mime: "audio/mpeg" });
  } catch (e) {
    return res.status(502).json({ error: String((e && e.message) || e).slice(0, 200) });
  } finally {
    try { if (tts && tts.close) tts.close(); } catch (e) {}
  }
};
