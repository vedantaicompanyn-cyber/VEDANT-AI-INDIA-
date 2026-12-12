import http from "node:http";

const PORT = Number(process.env.PORT || 3000);
const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",").map(value => value.trim()).filter(Boolean);
const rateWindowMs = 60_000;
const rateLimit = 20;
const requests = new Map();
const maxBodyBytes = 32 * 1024;

function send(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer"
  });
  res.end(JSON.stringify(payload));
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    return true;
  }
  return false;
}

async function readJson(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBodyBytes) throw new Error("BODY_TOO_LARGE");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function withinRateLimit(req) {
  const forwarded = req.headers["x-forwarded-for"];
  const ip = (typeof forwarded === "string" ? forwarded.split(",")[0] : req.socket.remoteAddress) || "unknown";
  const now = Date.now();
  const entry = requests.get(ip);
  if (!entry || now - entry.start >= rateWindowMs) {
    requests.set(ip, { start: now, count: 1 });
    return true;
  }
  entry.count += 1;
  return entry.count <= rateLimit;
}

const server = http.createServer(async (req, res) => {
  if (!applyCors(req, res)) return send(res, 403, { error: "Origin not allowed" });
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  const url = new URL(req.url || "/", "http://localhost");
  if (req.method === "GET" && url.pathname === "/health") {
    return send(res, 200, { ok: true, service: "VEDA API", configured: Boolean(API_KEY) });
  }
  if (req.method !== "POST" || url.pathname !== "/api/chat") {
    return send(res, 404, { error: "Not found" });
  }
  if (!withinRateLimit(req)) return send(res, 429, { error: "Too many requests. Please wait a moment." });
  if (!API_KEY) return send(res, 503, { error: "AI service is not configured on the server yet." });
  if (!req.headers["content-type"]?.includes("application/json")) {
    return send(res, 415, { error: "Content-Type must be application/json" });
  }

  try {
    const body = await readJson(req);
    if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 20) {
      return send(res, 400, { error: "Send between 1 and 20 messages." });
    }
    const contents = body.messages.map(message => {
      if (!message || !["user", "model"].includes(message.role) ||
          typeof message.content !== "string" || !message.content.trim() ||
          message.content.length > 6000) {
        throw new Error("INVALID_MESSAGE");
      }
      return { role: message.role, parts: [{ text: message.content.trim() }] };
    });
    if (!contents.some(message => message.role === "user")) {
      return send(res, 400, { error: "At least one user message is required." });
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": API_KEY
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: "You are VEDA, the AI assistant for VEDANT AI INDIA. Be helpful, clear, and honest. Never claim device controls or integrations are active unless the system confirms them." }]
          },
          contents,
          generationConfig: { temperature: 0.7, maxOutputTokens: 1200 }
        }),
        signal: AbortSignal.timeout(30_000)
      }
    );

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      console.error("Gemini API error:", response.status, errorBody?.error?.status || "unknown");
      return send(res, 502, { error: "The AI provider could not complete the request. Please try again." });
    }
    const data = await response.json();
    const reply = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "").join("").trim();
    if (!reply) return send(res, 502, { error: "The AI provider returned an empty response." });
    return send(res, 200, { reply });
  } catch (error) {
    if (error.message === "BODY_TOO_LARGE") return send(res, 413, { error: "Request is too large." });
    if (error.message === "INVALID_MESSAGE" || error instanceof SyntaxError) {
      return send(res, 400, { error: "Invalid chat request." });
    }
    console.error("Chat route failed:", error.name || "Error");
    return send(res, 500, { error: "Something went wrong. Please try again." });
  }
});

server.listen(PORT, () => {
  console.log(`VEDA API listening on port ${PORT}`);
});
