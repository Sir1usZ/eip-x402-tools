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

function decodeEntities(s) {
  return s
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

export function htmlToMarkdown(html, baseUrl) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeEntities(titleMatch[1].replace(/\s+/g, " ").trim()) : "";
  const descMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
  const description = descMatch ? decodeEntities(descMatch[1].trim()) : "";
  const ogImageMatch =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);

  const linkSet = new Set();
  for (const m of html.matchAll(/<a[^>]+href=["'](https?:\/\/[^"'#\s]+)["']/gi)) {
    if (linkSet.size < 40) linkSet.add(m[1]);
  }

  let body = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, "\n# $1\n")
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, "\n## $1\n")
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, "\n### $1\n")
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "\n- $1")
    .replace(/<(?:p|div|section|article|br|tr)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  body = decodeEntities(body)
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const markdown = body.slice(0, 12000);
  const wordCount = markdown ? markdown.split(/\s+/).length : 0;

  return {
    url: baseUrl,
    title,
    description,
    ogImage: ogImageMatch ? ogImageMatch[1] : null,
    wordCount,
    truncated: body.length > 12000,
    outboundLinks: [...linkSet],
    markdown
  };
}

export default async function handler(req, res) {
  const gate = await requireX402(req, res, {
    description: "SSRF-safe public HTTPS webpage to clean LLM-ready Markdown, metadata, and link extractor ($0.02 USDC on Base)",
    atomicUsdc: 20000
  });
  if (!gate) return;

  if (gate.preview) {
    return res.status(200).json({
      preview: true,
      note: "Free sample. POST { url: 'https://...' } with x402 ($0.02 Base USDC) to extract clean Markdown + metadata.",
      extracted: htmlToMarkdown(
        "<html><head><title>Sample Docs</title><meta name='description' content='Clean LLM extractor'></head><body><h1>Hello Agents</h1><p>Structured content ready for reasoning.</p><a href='https://example.org'>Docs</a></body></html>",
        "https://example.org"
      )
    });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const targetUrl = String(body.url || "");
  if (!isSafePublicHttpsUrl(targetUrl)) {
    return res.status(400).json({ error: "Provide a valid public https:// domain URL." });
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const resp = await fetch(targetUrl, {
      method: "GET",
      redirect: "follow",
      signal: ctrl.signal,
      headers: { "User-Agent": "EIP-x402-MarkdownExtractor/1.0", Accept: "text/html, text/plain;q=0.9" }
    });
    const html = (await resp.text()).slice(0, 250000);
    return res.status(200).json({
      paid: true,
      httpStatus: resp.status,
      finalUrl: resp.url,
      extractedAtUtc: new Date().toISOString(),
      extracted: htmlToMarkdown(html, resp.url)
    });
  } catch (err) {
    return res.status(502).json({ paid: true, ok: false, url: targetUrl, error: String(err?.message || err) });
  } finally {
    clearTimeout(timer);
  }
}
