import { setCors } from "../lib/x402.js";

export default function handler(req, res) {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(204).end();
  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost";
  const base = `${proto}://${host}`;
  res.status(200).json({
    version: 1,
    resources: [
      `${base}/api/audit-json`,
      `${base}/api/check-url`,
      `${base}/api/bounty-feed`,
      `${base}/api/extract-markdown`,
      `${base}/api/base-preflight`,
      `${base}/api/security-headers`
    ]
  });
}
