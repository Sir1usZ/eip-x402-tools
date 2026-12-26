import crypto from "node:crypto";
import { requireX402 } from "../lib/x402.js";

const SECRET_PATTERNS = [
  { name: "email", re: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i },
  { name: "api_key_like", re: /\b(?:sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|cph_[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{16})\b/ },
  { name: "private_key_pem", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ }
];

export function auditRecords(records, idField = "id") {
  const rowCount = records.length;
  const fieldStats = {};
  const seenIds = new Map();
  const duplicateIds = [];
  const piiHits = [];

  for (let i = 0; i < rowCount; i++) {
    const row = records[i];
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      continue;
    }
    if (idField in row && row[idField] !== null && row[idField] !== undefined) {
      const k = String(row[idField]);
      if (seenIds.has(k)) {
        duplicateIds.push({ id: k, firstRow: seenIds.get(k), duplicateRow: i });
      } else {
        seenIds.set(k, i);
      }
    }
    for (const [key, val] of Object.entries(row)) {
      if (!fieldStats[key]) {
        fieldStats[key] = { present: 0, nulls: 0, types: {} };
      }
      fieldStats[key].present += 1;
      if (val === null || val === undefined || val === "") {
        fieldStats[key].nulls += 1;
      } else {
        const t = Array.isArray(val) ? "array" : typeof val;
        fieldStats[key].types[t] = (fieldStats[key].types[t] || 0) + 1;
        if (typeof val === "string") {
          for (const pat of SECRET_PATTERNS) {
            if (pat.re.test(val)) {
              piiHits.push({ row: i, field: key, kind: pat.name });
            }
          }
        }
      }
    }
  }

  const typeDriftFields = [];
  const missingness = {};
  for (const [k, st] of Object.entries(fieldStats)) {
    const typeKeys = Object.keys(st.types);
    if (typeKeys.length > 1) {
      typeDriftFields.push({ field: k, types: st.types });
    }
    missingness[k] = {
      missingCount: rowCount - st.present + st.nulls,
      missingRatio: rowCount ? Number(((rowCount - st.present + st.nulls) / rowCount).toFixed(4)) : 0
    };
  }

  const canonical = JSON.stringify(records);
  const sha256 = crypto.createHash("sha256").update(canonical).digest("hex");
  const qualityScore = Math.max(
    0,
    100 - duplicateIds.length * 10 - typeDriftFields.length * 15 - piiHits.length * 20
  );

  return {
    rowCount,
    fieldCount: Object.keys(fieldStats).length,
    sha256,
    qualityScore,
    duplicateIds,
    typeDriftFields,
    piiOrSecretLeakHits: piiHits,
    missingness
  };
}

export default async function handler(req, res) {
  const gate = await requireX402(req, res, {
    description: "Deterministic JSON dataset quality, duplicate, type-drift, and secret-leak audit ($0.01 USDC on Base)",
    atomicUsdc: 10000
  });
  if (!gate) return;

  if (gate.preview) {
    const sample = [
      { id: "SKU-01", price: 19.5, currency: "USD" },
      { id: "SKU-01", price: "24.0", currency: "USD" },
      { id: "SKU-02", price: null, contact: "test@example.com" }
    ];
    return res.status(200).json({
      preview: true,
      note: "Free deterministic sample. POST { records: [...], idField: 'id' } with x402 X-PAYMENT ($0.01 Base USDC) for your own dataset.",
      audit: auditRecords(sample, "id")
    });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const records = body.records;
  const idField = typeof body.idField === "string" ? body.idField : "id";
  if (!Array.isArray(records) || records.length === 0 || records.length > 5000) {
    return res.status(400).json({ error: "Provide a JSON body with `records` array (1..5000 objects)." });
  }
  return res.status(200).json({
    paid: true,
    checkedAtUtc: new Date().toISOString(),
    audit: auditRecords(records, idField)
  });
}
