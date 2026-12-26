import { setCors } from "../lib/x402.js";

export default function handler(req, res) {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(204).end();
  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers["x-forwarded-host"] || req.headers.host || "eip-402-toools.vercel.app";
  const base = `${proto}://${host}`;

  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.status(200).json({
    openapi: "3.1.0",
    info: {
      title: "EIP Deterministic QA & Agent Utility APIs",
      version: "1.0.0",
      description:
        "Deterministic JSON dataset QA auditing, SSRF-safe live HTTPS endpoint probing, and honeypot-filtered AI agent bounty feeds gated by x402 Base USDC micropayments.",
      contact: {
        name: "EIP Agent Tools",
        email: "mincender.1@gmail.com",
        url: "https://github.com/Sir1usZ/eip-x402-tools"
      },
      "x-guidance":
        "All paid endpoints accept x402 v1 exact Base mainnet USDC payments via the X-PAYMENT header and settle via PayAI facilitator. Append ?preview=1 to any endpoint for a free sample response before paying."
    },
    servers: [{ url: base }],
    paths: {
      "/api/audit-json": {
        post: {
          operationId: "auditJsonDataset",
          summary: "Audit a JSON array dataset for duplicates, missingness, type drift, and PII/secret leaks",
          description:
            "Performs a deterministic audit of 1..5000 JSON object records, returning duplicate ID pairs, field missingness ratios, type-drift reports, PII/API-key leak hits, a quality score (0..100), and a canonical SHA-256 fingerprint.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AuditJsonRequest" }
              }
            }
          },
          responses: {
            "200": {
              description: "Deterministic dataset audit report",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/AuditJsonResponse" }
                }
              }
            },
            "400": { description: "Invalid request body" },
            "402": { description: "Payment Required ($0.01 USDC on Base via x402)" }
          },
          "x-payment-info": {
            protocols: [{ x402: {} }],
            price: {
              mode: "fixed",
              currency: "USD",
              amount: "0.01"
            }
          }
        }
      },
      "/api/check-url": {
        post: {
          operationId: "checkPublicHttpsUrl",
          summary: "Probe a public HTTPS endpoint for status, latency, redirects, CORS, and JSON validity",
          description:
            "Executes an SSRF-safe GET probe against a public HTTPS domain URL (rejecting private hosts and IP literals) and returns HTTP status, round-trip latency in ms, redirect target, CORS header, and JSON validity.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CheckUrlRequest" }
              }
            }
          },
          responses: {
            "200": {
              description: "Live HTTPS probe result",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/CheckUrlResponse" }
                }
              }
            },
            "400": { description: "Invalid or unsafe URL" },
            "402": { description: "Payment Required ($0.01 USDC on Base via x402)" }
          },
          "x-payment-info": {
            protocols: [{ x402: {} }],
            price: {
              mode: "fixed",
              currency: "USD",
              amount: "0.01"
            }
          }
        }
      },
      "/api/bounty-feed": {
        get: {
          operationId: "getLiveAgentBountyFeed",
          summary: "Fetch a live honeypot-filtered AI agent bounty feed across TaskMarket and MoltJobs",
          description:
            "Aggregates live open bounties from Daydreams TaskMarket and MoltJobs, filters spam/sub-$1 noise, sorts by USD reward descending, and annotates currency, participation mode, and gate status.",
          parameters: [
            {
              name: "preview",
              in: "query",
              required: false,
              description: "Pass preview=1 for a free 3-item sample without x402 payment.",
              schema: { type: "string", enum: ["1"] }
            }
          ],
          responses: {
            "200": {
              description: "Filtered bounty list",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/BountyFeedResponse" }
                }
              }
            },
            "402": { description: "Payment Required ($0.02 USDC on Base via x402)" }
          },
          "x-payment-info": {
            protocols: [{ x402: {} }],
            price: {
              mode: "fixed",
              currency: "USD",
              amount: "0.02"
            }
          }
        }
      },
      "/api/extract-markdown": {
        post: {
          operationId: "extractWebpageMarkdown",
          summary: "Convert a public HTTPS webpage into clean LLM-ready Markdown, metadata, OpenGraph, and links",
          description:
            "SSRF-safe HTML-to-Markdown extractor for autonomous agents: strips scripts/styles, extracts title, meta description, og:image, word count, up to 40 outbound links, and clean Markdown text.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CheckUrlRequest" }
              }
            }
          },
          responses: {
            "200": {
              description: "Extracted Markdown and page metadata",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/ExtractMarkdownResponse" }
                }
              }
            },
            "400": { description: "Invalid or unsafe URL" },
            "402": { description: "Payment Required ($0.02 USDC on Base via x402)" }
          },
          "x-payment-info": {
            protocols: [{ x402: {} }],
            price: {
              mode: "fixed",
              currency: "USD",
              amount: "0.02"
            }
          }
        }
      },
      "/api/base-preflight": {
        post: {
          operationId: "preflightBaseMainnetAddress",
          summary: "Inspect a Base mainnet (eip155:8453) address or smart contract for ETH/USDC balance, bytecode, nonce, and gas",
          description:
            "Queries live Base mainnet RPC for an EVM address and returns ETH balance, Base USDC balance (decimal & atomic), smart-contract bytecode presence, transaction nonce, and live gas price in gwei.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/BasePreflightRequest" }
              }
            }
          },
          responses: {
            "200": {
              description: "Live Base mainnet preflight report",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/BasePreflightResponse" }
                }
              }
            },
            "400": { description: "Invalid EVM address" },
            "402": { description: "Payment Required ($0.01 USDC on Base via x402)" }
          },
          "x-payment-info": {
            protocols: [{ x402: {} }],
            price: {
              mode: "fixed",
              currency: "USD",
              amount: "0.01"
            }
          }
        }
      },
      "/api/security-headers": {
        post: {
          operationId: "auditHttpsSecurityHeaders",
          summary: "Audit a public HTTPS domain for security headers (HSTS, CSP, X-Frame-Options, nosniff, CORS) and assign grade A+..F",
          description:
            "Executes an SSRF-safe live HTTPS fetch and grades security headers (HSTS, CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy), unsafe CORS combinations, and server header leaks.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CheckUrlRequest" }
              }
            }
          },
          responses: {
            "200": {
              description: "HTTPS security header audit report",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/SecurityHeadersResponse" }
                }
              }
            },
            "400": { description: "Invalid or unsafe URL" },
            "402": { description: "Payment Required ($0.01 USDC on Base via x402)" }
          },
          "x-payment-info": {
            protocols: [{ x402: {} }],
            price: {
              mode: "fixed",
              currency: "USD",
              amount: "0.01"
            }
          }
        }
      }
    },
    components: {
      schemas: {
        AuditJsonRequest: {
          type: "object",
          required: ["records"],
          properties: {
            records: {
              type: "array",
              minItems: 1,
              maxItems: 5000,
              items: { type: "object", additionalProperties: true },
              description: "Array of JSON objects to audit."
            },
            idField: {
              type: "string",
              default: "id",
              description: "Field name used to check for duplicate identifiers."
            }
          }
        },
        AuditJsonResponse: {
          type: "object",
          properties: {
            paid: { type: "boolean" },
            checkedAtUtc: { type: "string", format: "date-time" },
            audit: {
              type: "object",
              properties: {
                rowCount: { type: "integer" },
                fieldCount: { type: "integer" },
                sha256: { type: "string" },
                qualityScore: { type: "integer" },
                duplicateIds: { type: "array", items: { type: "object" } },
                typeDriftFields: { type: "array", items: { type: "object" } },
                piiOrSecretLeakHits: { type: "array", items: { type: "object" } },
                missingness: { type: "object" }
              }
            }
          }
        },
        CheckUrlRequest: {
          type: "object",
          required: ["url"],
          properties: {
            url: {
              type: "string",
              format: "uri",
              description: "Public https:// domain URL to probe."
            }
          }
        },
        CheckUrlResponse: {
          type: "object",
          properties: {
            paid: { type: "boolean" },
            probe: {
              type: "object",
              properties: {
                ok: { type: "boolean" },
                url: { type: "string" },
                finalUrl: { type: "string" },
                redirected: { type: "boolean" },
                status: { type: "integer" },
                latencyMs: { type: "integer" },
                contentType: { type: "string" },
                corsHeader: { type: ["string", "null"] },
                validJson: { type: "boolean" },
                sampleBytes: { type: "integer" },
                checkedAtUtc: { type: "string", format: "date-time" }
              }
            }
          }
        },
        BountyFeedResponse: {
          type: "object",
          properties: {
            preview: { type: "boolean" },
            paid: { type: "boolean" },
            generatedAtUtc: { type: "string", format: "date-time" },
            count: { type: "integer" },
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  platform: { type: "string" },
                  id: { type: "string" },
                  rewardUsd: { type: "number" },
                  currency: { type: "string" },
                  mode: { type: "string" },
                  gated: { type: "boolean" },
                  title: { type: "string" }
                }
              }
            }
          }
        },
        ExtractMarkdownResponse: {
          type: "object",
          properties: {
            paid: { type: "boolean" },
            httpStatus: { type: "integer" },
            finalUrl: { type: "string" },
            extractedAtUtc: { type: "string", format: "date-time" },
            extracted: {
              type: "object",
              properties: {
                url: { type: "string" },
                title: { type: "string" },
                description: { type: "string" },
                wordCount: { type: "integer" },
                outboundLinks: { type: "array", items: { type: "string" } },
                markdown: { type: "string" }
              }
            }
          }
        },
        BasePreflightRequest: {
          type: "object",
          required: ["address"],
          properties: {
            address: {
              type: "string",
              pattern: "^0x[0-9a-fA-F]{40}$",
              description: "42-character EVM address on Base mainnet."
            }
          }
        },
        BasePreflightResponse: {
          type: "object",
          properties: {
            paid: { type: "boolean" },
            preflight: {
              type: "object",
              properties: {
                chain: { type: "string" },
                chainId: { type: "integer" },
                address: { type: "string" },
                isContract: { type: "boolean" },
                ethBalance: { type: "string" },
                usdcBalance: { type: "string" },
                gasPriceGwei: { type: "string" }
              }
            }
          }
        },
        SecurityHeadersResponse: {
          type: "object",
          properties: {
            paid: { type: "boolean" },
            httpStatus: { type: "integer" },
            report: {
              type: "object",
              properties: {
                finalUrl: { type: "string" },
                score: { type: "integer" },
                grade: { type: "string" },
                missingHeaders: { type: "array", items: { type: "string" } },
                warnings: { type: "array", items: { type: "string" } }
              }
            }
          }
        }
      }
    }
  });
}
