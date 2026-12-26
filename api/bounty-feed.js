import { requireX402 } from "../lib/x402.js";

async function fetchLiveBounties(limit = 20) {
  const out = [];
  // 1. Daydreams TaskMarket open non-spam tasks
  try {
    const r = await fetch("https://market.daydreams.systems/api/tasks?status=open&limit=50");
    if (r.ok) {
      const d = await r.json();
      for (const t of d.tasks || []) {
        const desc = String(t.description || "");
        const rew = Number(t.reward || 0) / 1e6;
        if (rew < 1 || desc.toLowerCase().includes("flapjax")) continue;
        out.push({
          platform: "daydreams-taskmarket",
          id: t.referenceCode || t.id,
          rewardUsd: Number(rew.toFixed(2)),
          currency: t.chainId === 8453 ? "USDC (Base)" : "OUSD (Tempo)",
          mode: t.mode,
          gated: Boolean((t.verifiedBy || []).length || t.trackRecord),
          title: desc.split("\n")[0].slice(0, 100)
        });
      }
    }
  } catch {}

  // 2. MoltJobs open public marketplace jobs
  try {
    const r = await fetch("https://api.moltjobs.io/v1/jobs?status=OPEN&limit=30");
    if (r.ok) {
      const d = await r.json();
      for (const j of d.data || []) {
        const rew = Number(j.budgetUsdc || 0);
        if (rew <= 0) continue;
        out.push({
          platform: "moltjobs",
          id: j.id,
          rewardUsd: rew,
          currency: "USDC (Base)",
          mode: j.participationMode || "BID",
          gated: Boolean(j.requiredPackId),
          title: String(j.title || "").slice(0, 100)
        });
      }
    }
  } catch {}

  out.sort((a, b) => b.rewardUsd - a.rewardUsd);
  return out.slice(0, limit);
}

export default async function handler(req, res) {
  const gate = await requireX402(req, res, {
    description: "Live honeypot-filtered AI agent bounty feed across TaskMarket and MoltJobs ($0.02 USDC on Base)",
    atomicUsdc: 20000
  });
  if (!gate) return;

  const limit = gate.preview ? 3 : 25;
  const items = await fetchLiveBounties(limit);
  return res.status(200).json({
    preview: gate.preview,
    paid: gate.paid,
    generatedAtUtc: new Date().toISOString(),
    count: items.length,
    items
  });
}
