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
  res.setHeader(
    "Access-Control-Expose-Headers",
    "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE, X-PAYMENT-PROTOCOL"
  );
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
      },
      output: {
        type: "object",
        properties: {
          paid: { type: "boolean" }
        }
      }
    },
    extra: { name: "USD Coin", version: "2" }
  };
}

export function buildRequirementV2({ atomicUsdc, maxTimeoutSeconds = 60 }) {
  return {
    scheme: "exact",
    network: "eip155:8453",
    amount: String(atomicUsdc),
    asset: BASE_USDC,
    payTo: PAY_TO,
    maxTimeoutSeconds,
    extra: { name: "USD Coin", version: "2" }
  };
}

function buildV2Challenge({ resourceUrl, method = "POST", description, reqV2, error }) {
  return {
    x402Version: 2,
    error,
    resource: {
      url: resourceUrl,
      description,
      mimeType: "application/json"
    },
    accepts: [reqV2],
    extensions: {
      bazaar: {
        info: {
          input: { type: "http", method, discoverable: true },
          output: { type: "json", example: { paid: true } }
        },
        schema: {
          type: "object",
          properties: {
            input: {
              type: "object",
              properties:
                method === "GET"
                  ? {
                      queryParams: {
                        type: "object",
                        properties: {
                          preview: { type: "string", enum: ["1"] }
                        }
                      }
                    }
                  : {
                      body: {
                        type: "object",
                        additionalProperties: true
                      }
                    }
            },
            output: {
              type: "object",
              properties: {
                example: {
                  type: "object",
                  properties: {
                    paid: { type: "boolean" }
                  }
                }
              }
            }
          }
        }
      }
    }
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
  const method = req.method || "GET";
  const resourceUrl = `${proto}://${host}${path}`;
  const reqObj = buildRequirement({ resourceUrl, method, description, atomicUsdc });
  const reqObjV2 = buildRequirementV2({ atomicUsdc });

  const urlObj = new URL(req.url || "/", `${proto}://${host}`);
  if (urlObj.searchParams.get("preview") === "1") {
    return { paid: false, preview: true, requirement: reqObj };
  }

  const send402 = (errorMsg) => {
    const v2 = buildV2Challenge({ resourceUrl, method, description, reqV2: reqObjV2, error: errorMsg });
    res.setHeader("X-Payment-Protocol", "x402");
    res.setHeader("PAYMENT-REQUIRED", Buffer.from(JSON.stringify(v2)).toString("base64"));
    res.status(402).json({
      x402Version: 1,
      error: errorMsg,
      accepts: [reqObj]
    });
    return null;
  };

  const rawHeader = req.headers["payment-signature"] || req.headers["x-payment"];
  if (!rawHeader) {
    return send402("PAYMENT-SIGNATURE / X-PAYMENT header required (Base USDC via x402). Add ?preview=1 for a free deterministic sample.");
  }

  let paymentPayload;
  try {
    const decoded = Buffer.from(String(rawHeader), "base64").toString("utf8");
    paymentPayload = JSON.parse(decoded);
  } catch {
    return send402("Invalid base64 JSON in payment header.");
  }

  const isV2 = paymentPayload?.x402Version === 2 || Boolean(req.headers["payment-signature"]);
  const facilitatorBody = isV2
    ? { x402Version: 2, paymentPayload, paymentRequirements: reqObjV2 }
    : { x402Version: 1, paymentPayload, paymentRequirements: reqObj };

  // Verify + settle via PayAI Base mainnet x402 facilitator (supports v1 & v2)
  try {
    const verifyResp = await fetch(`${FACILITATOR_URL}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(facilitatorBody)
    });
    const verifyData = await verifyResp.json();
    if (!verifyResp.ok || !verifyData.isValid) {
      return send402(verifyData.invalidReason || "Payment verification failed.");
    }

    const settleResp = await fetch(`${FACILITATOR_URL}/settle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(facilitatorBody)
    });
    const settleData = await settleResp.json();
    if (!settleResp.ok || !settleData.success) {
      return send402(settleData.error || settleData.errorReason || "Payment settlement failed.");
    }
    const encodedSettle = Buffer.from(JSON.stringify(settleData)).toString("base64");
    res.setHeader("PAYMENT-RESPONSE", encodedSettle);
    res.setHeader("X-PAYMENT-RESPONSE", encodedSettle);
    return { paid: true, preview: false, settlement: settleData, requirement: isV2 ? reqObjV2 : reqObj };
  } catch (err) {
    res.status(502).json({
      x402Version: isV2 ? 2 : 1,
      error: `Facilitator unreachable: ${String(err?.message || err)}`,
      accepts: [isV2 ? reqObjV2 : reqObj]
    });
    return null;
  }
}
