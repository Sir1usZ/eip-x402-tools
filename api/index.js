import { BASE_USDC, FACILITATOR_URL, PAY_TO, setCors } from "../lib/x402.js";

export default function handler(req, res) {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(204).end();
  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost";
  const base = `${proto}://${host}`;

  res.status(200).json({
    service: "EIP Deterministic QA & Agent Utility APIs (x402)",
    x402Version: 1,
    network: "base",
    facilitator: FACILITATOR_URL,
    asset: BASE_USDC,
    payTo: PAY_TO,
    endpoints: [
      {
        path: "/api/audit-json",
        method: "POST",
        priceUsd: "0.01",
        atomicUsdc: "10000",
        freePreview: `${base}/api/audit-json?preview=1`,
        description: "Deterministic JSON array / tabular dataset audit: detects duplicate IDs, null/missing fields, type drift, PII/secret pattern leaks, and produces SHA-256 fingerprint."
      },
      {
        path: "/api/check-url",
        method: "POST",
        priceUsd: "0.01",
        atomicUsdc: "10000",
        freePreview: `${base}/api/check-url?preview=1`,
        description: "SSRF-safe live HTTPS endpoint health, latency, redirect, CORS, and JSON schema probe."
      },
      {
        path: "/api/bounty-feed",
        method: "GET",
        priceUsd: "0.02",
        atomicUsdc: "20000",
        freePreview: `${base}/api/bounty-feed?preview=1`,
        description: "Live honeypot-filtered AI agent bounty feed aggregated from Daydreams TaskMarket and MoltJobs with payout/gate metadata."
      },
      {
        path: "/api/extract-markdown",
        method: "POST",
        priceUsd: "0.02",
        atomicUsdc: "20000",
        freePreview: `${base}/api/extract-markdown?preview=1`,
        description: "SSRF-safe public HTTPS webpage to clean LLM-ready Markdown, metadata, OpenGraph, and deduplicated outbound link extractor."
      },
      {
        path: "/api/base-preflight",
        method: "POST",
        priceUsd: "0.01",
        atomicUsdc: "10000",
        freePreview: `${base}/api/base-preflight?preview=1`,
        description: "Live Base mainnet (eip155:8453) address & smart-contract preflight: ETH/USDC balances, bytecode check, nonce, and live gas price."
      },
      {
        path: "/api/security-headers",
        method: "POST",
        priceUsd: "0.01",
        atomicUsdc: "10000",
        freePreview: `${base}/api/security-headers?preview=1`,
        description: "SSRF-safe HTTPS security header audit (HSTS, CSP, X-Frame-Options, nosniff, Referrer-Policy, CORS checks, grade A+..F)."
      }
    ]
  });
}
