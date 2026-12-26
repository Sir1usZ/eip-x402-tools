import { requireX402 } from "../lib/x402.js";

function isSafePublicHttpsUrl(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    if (
      h === "localhost" ||
      h.endsWith(".local") ||
      h.endsWith(".internal") ||
      /^(\d+\.){3}\d+$/.test(h) ||
      h.includes(":")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function probeUrl(targetUrl) {
  const started = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const resp = await fetch(targetUrl, {
      method: "GET",
      redirect: "follow",
      signal: ctrl.signal,
      headers: { "User-Agent": "EIP-x402-Watchtower/1.0" }
    });
    const latencyMs = Date.now() - started;
    const contentType = resp.headers.get("content-type") || "";
    const text = (await resp.text()).slice(0, 8192);
    let validJson = false;
    if (contentType.includes("json") || text.trim().startsWith("{") || text.trim().startsWith("[")) {
      try {
        JSON.parse(text);
        validJson = true;
      } catch {
        validJson = false;
      }
    }
    return {
      ok: resp.ok,
      url: targetUrl,
      finalUrl: resp.url,
      redirected: resp.redirected,
      status: resp.status,
      latencyMs,
      contentType,
      corsHeader: resp.headers.get("access-control-allow-origin"),
      validJson,
      sampleBytes: text.length,
      checkedAtUtc: new Date().toISOString()
    };
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req, res) {
  const gate = await requireX402(req, res, {
    description: "SSRF-safe live HTTPS endpoint availability, latency, CORS, and JSON validity check ($0.01 USDC on Base)",
    atomicUsdc: 10000
  });
  if (!gate) return;

  if (gate.preview) {
    return res.status(200).json({
      preview: true,
      note: "Free sample response. POST { url: 'https://...' } with x402 X-PAYMENT ($0.01 Base USDC) for live checks.",
      example: {
        ok: true,
        url: "https://api.github.com",
        status: 200,
        latencyMs: 142,
        contentType: "application/json; charset=utf-8",
        validJson: true
      }
    });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const targetUrl = String(body.url || "");
  if (!isSafePublicHttpsUrl(targetUrl)) {
    return res.status(400).json({ error: "Provide a valid public https:// domain URL (IP literals & private hosts rejected)." });
  }
  try {
    const result = await probeUrl(targetUrl);
    return res.status(200).json({ paid: true, probe: result });
  } catch (err) {
    return res.status(502).json({ paid: true, ok: false, url: targetUrl, error: String(err?.message || err) });
  }
}
