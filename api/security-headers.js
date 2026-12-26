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

export function scoreSecurityHeaders(headersMap, finalUrl) {
  const get = (k) => headersMap[k.toLowerCase()] || null;
  const checks = [
    { header: "strict-transport-security", weight: 25, present: Boolean(get("strict-transport-security")), value: get("strict-transport-security") },
    { header: "content-security-policy", weight: 25, present: Boolean(get("content-security-policy")), value: get("content-security-policy") },
    { header: "x-content-type-options", weight: 15, present: (get("x-content-type-options") || "").toLowerCase() === "nosniff", value: get("x-content-type-options") },
    { header: "x-frame-options", weight: 15, present: Boolean(get("x-frame-options")) || /frame-ancestors/i.test(get("content-security-policy") || ""), value: get("x-frame-options") },
    { header: "referrer-policy", weight: 10, present: Boolean(get("referrer-policy")), value: get("referrer-policy") },
    { header: "permissions-policy", weight: 10, present: Boolean(get("permissions-policy")), value: get("permissions-policy") }
  ];
  let score = checks.reduce((acc, c) => acc + (c.present ? c.weight : 0), 0);
  const warnings = [];
  const acao = get("access-control-allow-origin");
  const acac = get("access-control-allow-credentials");
  if (acao === "*" && (acac || "").toLowerCase() === "true") {
    score = Math.max(0, score - 20);
    warnings.push("Unsafe CORS: Access-Control-Allow-Origin '*' combined with Allow-Credentials 'true'.");
  }
  const poweredBy = get("x-powered-by");
  if (poweredBy) {
    warnings.push(`Information disclosure: X-Powered-By exposes '${poweredBy}'.`);
  }
  const grade = score >= 90 ? "A+" : score >= 80 ? "A" : score >= 65 ? "B" : score >= 50 ? "C" : score >= 35 ? "D" : "F";
  return {
    finalUrl,
    score,
    grade,
    checks,
    missingHeaders: checks.filter((c) => !c.present).map((c) => c.header),
    corsAllowOrigin: acao,
    serverHeader: get("server"),
    warnings,
    checkedAtUtc: new Date().toISOString()
  };
}

export default async function handler(req, res) {
  const gate = await requireX402(req, res, {
    description: "SSRF-safe HTTPS security header posture audit (HSTS, CSP, X-Frame-Options, nosniff, CORS, grade A+..F) ($0.01 USDC on Base)",
    atomicUsdc: 10000
  });
  if (!gate) return;

  if (gate.preview) {
    return res.status(200).json({
      preview: true,
      note: "Free sample. POST { url: 'https://...' } with x402 ($0.01 Base USDC) for a live HTTPS security header audit.",
      report: scoreSecurityHeaders(
        {
          "strict-transport-security": "max-age=63072000; includeSubDomains",
          "x-content-type-options": "nosniff",
          "x-frame-options": "DENY",
          "referrer-policy": "strict-origin-when-cross-origin"
        },
        "https://example.com"
      )
    });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const targetUrl = String(body.url || "");
  if (!isSafePublicHttpsUrl(targetUrl)) {
    return res.status(400).json({ error: "Provide a valid public https:// domain URL." });
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const resp = await fetch(targetUrl, {
      method: "GET",
      redirect: "follow",
      signal: ctrl.signal,
      headers: { "User-Agent": "EIP-x402-SecurityAudit/1.0" }
    });
    const map = {};
    resp.headers.forEach((v, k) => {
      map[k.toLowerCase()] = v;
    });
    return res.status(200).json({
      paid: true,
      httpStatus: resp.status,
      report: scoreSecurityHeaders(map, resp.url)
    });
  } catch (err) {
    return res.status(502).json({ paid: true, ok: false, url: targetUrl, error: String(err?.message || err) });
  } finally {
    clearTimeout(timer);
  }
}
