import assert from "node:assert/strict";
import indexHandler from "./api/index.js";
import auditHandler, { auditRecords } from "./api/audit-json.js";
import checkUrlHandler from "./api/check-url.js";

function mockRes() {
  const headers = {};
  let statusCode = 200;
  let body = null;
  return {
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    status(c) { statusCode = c; return this; },
    json(obj) { body = obj; return this; },
    end() { return this; },
    get result() { return { statusCode, headers, body }; }
  };
}

// 1. Root catalog discovery
const r0 = mockRes();
indexHandler({ method: "GET", url: "/", headers: { host: "example.vercel.app" } }, r0);
assert.equal(r0.result.statusCode, 200);
assert.equal(r0.result.body.payTo, "0x3Af559305f689EbeC575F037F1E9A6B3Abb5c9Cd");
assert.equal(r0.result.body.endpoints.length, 3);

// 2. Unpaid POST /api/audit-json MUST return HTTP 402 with Base USDC PayTo
const r1 = mockRes();
await auditHandler({ method: "POST", url: "/api/audit-json", headers: { host: "example.vercel.app" }, body: { records: [{ id: 1 }] } }, r1);
assert.equal(r1.result.statusCode, 402);
assert.equal(r1.result.body.accepts[0].network, "base");
assert.equal(r1.result.body.accepts[0].payTo, "0x3Af559305f689EbeC575F037F1E9A6B3Abb5c9Cd");
assert.equal(r1.result.body.accepts[0].maxAmountRequired, "10000");

// 3. Free preview GET /api/audit-json?preview=1 returns 200 with deterministic audit
const r2 = mockRes();
await auditHandler({ method: "GET", url: "/api/audit-json?preview=1", headers: { host: "example.vercel.app" } }, r2);
assert.equal(r2.result.statusCode, 200);
assert.equal(r2.result.body.preview, true);
assert.equal(r2.result.body.audit.duplicateIds.length, 1);
assert.equal(r2.result.body.audit.typeDriftFields.length, 1);
assert.equal(r2.result.body.audit.piiOrSecretLeakHits.length, 1);

// 4. Direct unit check on auditRecords
const direct = auditRecords([{ id: "a", v: 1 }, { id: "b", v: 2 }], "id");
assert.equal(direct.qualityScore, 100);
assert.equal(direct.duplicateIds.length, 0);

// 5. Unpaid /api/check-url returns 402
const r3 = mockRes();
await checkUrlHandler({ method: "POST", url: "/api/check-url", headers: { host: "example.vercel.app" }, body: { url: "https://api.github.com" } }, r3);
assert.equal(r3.result.statusCode, 402);

console.log("ALL 5 x402 API UNIT TESTS PASSED (HTTP 402 Base USDC gate + deterministic audit verified)");
