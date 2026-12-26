import { BASE_USDC, requireX402 } from "../lib/x402.js";

const BASE_RPCS = ["https://base-rpc.publicnode.com", "https://mainnet.base.org"];

async function rpcCall(method, params) {
  let lastErr = "RPC failed";
  for (const url of BASE_RPCS) {
    try {
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": "EIP-x402-BasePreflight/1.0" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params })
      });
      if (!resp.ok) {
        lastErr = `HTTP ${resp.status}`;
        continue;
      }
      const data = await resp.json();
      if (data.error) {
        lastErr = data.error.message || JSON.stringify(data.error);
        continue;
      }
      return data.result;
    } catch (e) {
      lastErr = String(e?.message || e);
    }
  }
  throw new Error(lastErr);
}

export async function preflightBaseAddress(address) {
  const padded = address.toLowerCase().slice(2).padStart(64, "0");
  const [ethHex, usdcHex, codeHex, nonceHex, gasPriceHex, blockHex] = await Promise.all([
    rpcCall("eth_getBalance", [address, "latest"]),
    rpcCall("eth_call", [{ to: BASE_USDC, data: `0x70a08231${padded}` }, "latest"]),
    rpcCall("eth_getCode", [address, "latest"]),
    rpcCall("eth_getTransactionCount", [address, "latest"]),
    rpcCall("eth_gasPrice", []),
    rpcCall("eth_blockNumber", [])
  ]);

  const ethWei = BigInt(ethHex || "0x0");
  const usdcAtomic = BigInt(usdcHex && usdcHex !== "0x" ? usdcHex : "0x0");
  const gasWei = BigInt(gasPriceHex || "0x0");
  const isContract = Boolean(codeHex && codeHex !== "0x" && codeHex.length > 2);

  return {
    chain: "base",
    chainId: 8453,
    address,
    blockNumber: Number(BigInt(blockHex || "0x0")),
    isContract,
    accountType: isContract ? "smart_contract" : "eoa",
    txNonce: Number(BigInt(nonceHex || "0x0")),
    ethBalance: (Number(ethWei) / 1e18).toFixed(8),
    usdcBalance: (Number(usdcAtomic) / 1e6).toFixed(6),
    usdcAtomic: usdcAtomic.toString(),
    gasPriceGwei: (Number(gasWei) / 1e9).toFixed(6),
    hasGasForTx: ethWei > 10_000_000_000_000n,
    checkedAtUtc: new Date().toISOString()
  };
}

export default async function handler(req, res) {
  const gate = await requireX402(req, res, {
    description: "Live Base mainnet (eip155:8453) address & contract preflight: ETH/USDC balances, bytecode check, nonce, and gas price ($0.01 USDC on Base)",
    atomicUsdc: 10000
  });
  if (!gate) return;

  if (gate.preview) {
    return res.status(200).json({
      preview: true,
      note: "Free sample. POST { address: '0x...' } with x402 ($0.01 Base USDC) for live Base mainnet preflight.",
      preflight: {
        chain: "base",
        chainId: 8453,
        address: BASE_USDC,
        isContract: true,
        accountType: "smart_contract",
        ethBalance: "0.00000000",
        usdcBalance: "0.000000",
        gasPriceGwei: "0.005000"
      }
    });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const address = String(body.address || "").trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) {
    return res.status(400).json({ error: "Provide a valid 42-character 0x EVM address in `address`." });
  }

  try {
    const preflight = await preflightBaseAddress(address);
    return res.status(200).json({ paid: true, preflight });
  } catch (err) {
    return res.status(502).json({ paid: true, ok: false, address, error: String(err?.message || err) });
  }
}
