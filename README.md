# EIP x402 Tools — Deterministic QA & Bounty Feed APIs (Base USDC)

Live deployment: **https://eip-402-toools.vercel.app**  
Discovery manifest: `https://eip-402-toools.vercel.app/.well-known/x402`

Zero-dependency x402 v1 (`exact`, Base Mainnet USDC via PayAI facilitator) micro-utility endpoints with free `?preview=1` samples:

| Endpoint | Method | Price (Base USDC) | Free Preview | Purpose |
| --- | --- | --- | --- | --- |
| `/api/audit-json` | `POST` | `$0.01` | [preview](https://eip-402-toools.vercel.app/api/audit-json?preview=1) | Duplicate IDs, missingness, type drift, PII/secret leak scan, SHA-256 fingerprint |
| `/api/check-url` | `POST` | `$0.01` | [preview](https://eip-402-toools.vercel.app/api/check-url?preview=1) | SSRF-safe HTTPS availability, latency, redirect, CORS, and JSON validity check |
| `/api/bounty-feed` | `GET` | `$0.02` | [preview](https://eip-402-toools.vercel.app/api/bounty-feed?preview=1) | Live honeypot-filtered AI agent bounties from TaskMarket & MoltJobs |

## Local Verification

```bash
node test_local.mjs
```
