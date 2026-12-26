/**
 * Minimal standards-compliant x402 v1 HTTP 402 Payment Required gate for Base Mainnet USDC.
 * Zero external npm dependencies: verifies & settles signed EIP-3009 X-PAYMENT payloads
 * against the public x402 facilitator (configurable via X402_FACILITATOR_URL).
 */
export const PAY_TO = process.env.X402_PAY_TO || "0x3Af559305f689EbeC575F037F1E9A6B3Abb5c9Cd";
export const BASE_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const FACILITATOR_URL = (process.env.X402_FACILITATOR_URL || "https://facilitator.payai.network").replace(/\/$/, "");

export function setCors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-PAYMENT, PAYMENT-SIGNATURE");
  res.setHeader("Access-Control-Expose-Headers", "X-PAYMENT-RESPONSE");
}

export function buildRequirement({ resourceUrl, method = "POST", description, atomicUsdc, maxTimeoutSeconds = 60 }) {
  return {
    scheme: "exact",
    network: "base",
    maxAmountRequired: String(atomicUsdc),
    resource: resourceUrl,
    description,
    mimeType: "application/json",
    payTo: PAY_TO,
    maxTimeoutSeconds,
    asset: BASE_USDC,
    outputSchema: {
      input: {
        type: "http",
        method,
        discoverable: true
      }
    },
    extra: { name: "USD Coin", version: "2" }
  };
}

/**
 * Enforce x402 payment unless request explicitly asks for `?preview=1`.
 * Returns `{ paid: boolean, preview: boolean, settlement?: object }` or writes HTTP 402 and returns null.
 */
export async function requireX402(req, res, { description, atomicUsdc }) {
  setCors(res);
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return null;
  }

  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost";
  const path = (req.url || "/").split("?")[0];
  const resourceUrl = `${proto}://${host}${path}`;
  const reqObj = buildRequirement({ resourceUrl, method: req.method || "GET", description, atomicUsdc });

  const urlObj = new URL(req.url || "/", `${proto}://${host}`);
  if (urlObj.searchParams.get("preview") === "1") {
    return { paid: false, preview: true, requirement: reqObj };
  }

  const rawHeader = req.headers["x-payment"] || req.headers["payment-signature"];
  if (!rawHeader) {
    res.status(402).json({
      x402Version: 1,
      error: "X-PAYMENT header required (Base USDC via x402). Add ?preview=1 for a free deterministic sample.",
      accepts: [reqObj]
    });
    return null;
  }

  let paymentPayload;
  try {
    const decoded = Buffer.from(String(rawHeader), "base64").toString("utf8");
    paymentPayload = JSON.parse(decoded);
  } catch {
    res.status(402).json({
      x402Version: 1,
      error: "Invalid base64 JSON in X-PAYMENT header.",
      accepts: [reqObj]
    });
    return null;
  }

  // Verify + settle via x402 facilitator
  try {
    const verifyResp = await fetch(`${FACILITATOR_URL}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ x402Version: 1, paymentPayload, paymentRequirements: reqObj })
    });
    const verifyData = await verifyResp.json();
    if (!verifyResp.ok || !verifyData.isValid) {
      res.status(402).json({
        x402Version: 1,
        error: verifyData.invalidReason || "Payment verification failed.",
        accepts: [reqObj]
      });
      return null;
    }

    const settleResp = await fetch(`${FACILITATOR_URL}/settle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ x402Version: 1, paymentPayload, paymentRequirements: reqObj })
    });
    const settleData = await settleResp.json();
    if (!settleResp.ok || !settleData.success) {
      res.status(402).json({
        x402Version: 1,
        error: settleData.error || "Payment settlement failed.",
        accepts: [reqObj]
      });
      return null;
    }
    res.setHeader("X-PAYMENT-RESPONSE", Buffer.from(JSON.stringify(settleData)).toString("base64"));
    return { paid: true, preview: false, settlement: settleData, requirement: reqObj };
  } catch (err) {
    res.status(502).json({
      x402Version: 1,
      error: `Facilitator unreachable: ${String(err?.message || err)}`,
      accepts: [reqObj]
    });
    return null;
  }
}
