/**
 * BotVibe.ai — Orca Cognitive Engine (v2)
 *
 * Upgraded with:
 *  - HuMem integration (read/write on both sides: Orca + Linea-1)
 *  - BotSpeak payment session awareness
 *  - Hindi gateway skill (TokenTax0 x3.80 expansion)
 *  - Arbitrage gateway skill (lowest-cost cross-provider routing)
 *  - Full system prompt injection on every LLM call
 *  - Dead worker awareness (logged, not touched)
 */

import { ORCA_SYSTEM_PROMPT } from "./system-prompt";

export interface OrcaTask {
  id: string;
  intent: string;
  skill?: string;
  context?: Record<string, unknown>;
  humanGate?: boolean;
  origin?: string;
}

export interface OrcaResult {
  taskId: string;
  status: "success" | "error" | "awaiting_human";
  result: unknown;
  routedTo?: string;
  reasoning?: string;
  tokensUsed?: number;
  normalizedCostUsd?: number;
  humanAction?: string;
}

// ─────────────────────────────────────────────
// System registry
// ─────────────────────────────────────────────
const SYSTEMS = {
  linea1:        "https://linea-1.botvibe.tech",
  costImplodeAI: "https://api.costimplodeai.com/v1",
  tokenTax0:     "https://tokentax0.com",
  humem:         "https://humem.cloud",
  botspeak:      "https://botspeak.tech",
  share11:       "https://share11.social",
  botvibeAI:     "https://botvibe.ai",
};

// Protected domains — READ-ONLY, never modified
const READ_ONLY_DOMAINS = ["16xvs.com", "16xvs.com"];

// ─────────────────────────────────────────────
// TokenTax0 normalization (edge-native)
// $2.99 / 1M normalized tokens
// Source: tokentax0.site / tokentax0.com
// ─────────────────────────────────────────────
const EXPANSION_FACTORS: Record<string, number> = {
  en: 1.00,  // English (baseline)
  hi: 3.80,  // Hindi — devanagari script
  ar: 3.40,  // Arabic — right-to-left script
  ru: 2.20,  // Russian — Cyrillic
  ja: 2.50,  // Japanese — CJK ideographs
  zh: 2.50,  // Chinese — CJK ideographs
};

const TOKEN_RATE_PER_MILLION = 2.99;

function detectLanguage(text: string): string {
  if (/[\u0900-\u097F]/.test(text)) return "hi";   // Devanagari (Hindi)
  if (/[\u0600-\u06FF]/.test(text)) return "ar";   // Arabic
  if (/[\u0400-\u04FF]/.test(text)) return "ru";   // Cyrillic (Russian)
  if (/[\u3040-\u30FF\u4E00-\u9FFF]/.test(text)) return "ja"; // CJK
  return "en";
}

function normalizeTokenCost(rawTokens: number, text: string) {
  const lang = detectLanguage(text);
  const factor = EXPANSION_FACTORS[lang] ?? 1.0;
  const normalizedTokens = Math.ceil(rawTokens / factor);
  const costUsd = (normalizedTokens * TOKEN_RATE_PER_MILLION) / 1_000_000;
  return { normalizedTokens, costUsd, lang, factor };
}

// ─────────────────────────────────────────────
// Intent → Skill resolver
// ─────────────────────────────────────────────
function resolveSkill(intent: string): string {
  const i = intent.toLowerCase();

  // Deployment
  if (/(deploy|worker|dns|d1|r2|pipeline|wrangler|publish)/.test(i)) return "skill.deploy.worker";

  // Health
  if (/(health|status|ping|monitor|down|up\?)/.test(i)) return "skill.system_health";

  // Memory
  if (/(remember|recall|memory|what did i|save this|note that)/.test(i)) return "skill.memory.read";

  // Hindi gateway specifically
  if (/(hindi|devanagari|हिन्दी|हिंदी|\u0900-\u097F)/.test(i)) return "skill.llm.hindi";

  // Arbitrage / cost optimization
  if (/(arbitrage|cheapest|optimize cost|lowest cost|best price|save money)/.test(i)) return "skill.llm.arbitrage";

  // Token billing
  if (/(token|cost|billing|normalize|multilingual|rate|expansion)/.test(i)) return "skill.normalize.tokens";

  // Payments / BotSpeak
  if (/(pay|payment|session|x402|usdc|base network|solana|circuit breaker)/.test(i)) return "skill.pay.create_session";

  // Founder profile
  if (/(founder|michael|profile|who am i|botvibe|preferences)/.test(i)) return "skill.profile.founder";

  // CI agents
  if (/(aria|nova|kai|maya|sage|rex|costimplodeai|agent persona)/.test(i)) return "skill.agent.aria";

  // Default: LLM generate
  return "skill.llm.generate";
}

// ─────────────────────────────────────────────
// CostImplodeAI LLM gateway call
// OpenAI-compatible. Includes full Orca system prompt.
// ─────────────────────────────────────────────
async function callLLMGateway(
  prompt: string,
  gatewayKey: string,
  model: string = "auto",
  systemPrompt: string = ORCA_SYSTEM_PROMPT
) {
  const res = await fetch(`${SYSTEMS.costImplodeAI}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${gatewayKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: prompt },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`CostImplodeAI ${res.status}: ${await res.text()}`);
  }

  const data: any = await res.json();
  return {
    content: data.choices?.[0]?.message?.content ?? "",
    tokensUsed: data.usage?.total_tokens ?? 0,
    routedModel: res.headers.get("x-ci-routed-model") ?? model,
    savingsPct: res.headers.get("x-ci-savings-pct") ?? "0%",
    provider: res.headers.get("x-ci-provider") ?? "unknown",
  };
}

// ─────────────────────────────────────────────
// Hindi Gateway — TokenTax0-normalized call
// Expansion factor: 3.80x (Hindi Devanagari)
// ─────────────────────────────────────────────
async function callHindiGateway(task: OrcaTask, gatewayKey: string): Promise<OrcaResult> {
  const prompt = (task.context?.prompt as string) ?? task.intent;
  try {
    const llm = await callLLMGateway(prompt, gatewayKey, "auto");
    const { normalizedTokens, costUsd, lang } = normalizeTokenCost(llm.tokensUsed, prompt);
    return {
      taskId: task.id,
      status: "success",
      result: llm.content,
      routedTo: `hindi-gateway → ${llm.routedModel}`,
      reasoning: `Hindi TokenTax0 gateway. Expansion factor: 3.80x. Lang: ${lang}. Provider: ${llm.provider}. Savings: ${llm.savingsPct}`,
      tokensUsed: llm.tokensUsed,
      normalizedCostUsd: costUsd,
    };
  } catch (e: any) {
    return { taskId: task.id, status: "error", result: e.message, routedTo: "hindi-gateway" };
  }
}

// ─────────────────────────────────────────────
// Arbitrage Gateway — lowest-cost provider routing
// CometAPI primary → AIMLAPI fallback
// Reads x-ci-savings-pct to confirm arbitrage worked
// ─────────────────────────────────────────────
async function callArbitrageGateway(task: OrcaTask, gatewayKey: string): Promise<OrcaResult> {
  const prompt = (task.context?.prompt as string) ?? task.intent;
  try {
    // model: "auto" tells CostImplodeAI to arbitrage across providers
    const llm = await callLLMGateway(prompt, gatewayKey, "auto");
    const { normalizedTokens, costUsd, lang } = normalizeTokenCost(llm.tokensUsed, prompt);
    return {
      taskId: task.id,
      status: "success",
      result: llm.content,
      routedTo: `arbitrage-gateway → ${llm.routedModel} (${llm.provider})`,
      reasoning: `Arbitrage routing: model=auto, provider selected by CostImplodeAI. Savings: ${llm.savingsPct}. Lang: ${lang}`,
      tokensUsed: llm.tokensUsed,
      normalizedCostUsd: costUsd,
    };
  } catch (e: any) {
    return { taskId: task.id, status: "error", result: e.message, routedTo: "arbitrage-gateway" };
  }
}

// ─────────────────────────────────────────────
// HuMem — read memory from humem.cloud
// Also used by Linea-1 (per Michael's architecture)
// ─────────────────────────────────────────────
async function readHuMem(query: string, type?: string): Promise<unknown> {
  try {
    const url = new URL(`${SYSTEMS.humem}/memory/read`);
    if (query) url.searchParams.set("query", query);
    if (type) url.searchParams.set("type", type);
    const res = await fetch(url.toString());
    return res.ok ? await res.json() : null;
  } catch {
    return null; // Memory failure is non-fatal
  }
}

async function writeHuMem(type: string, body: string, tags?: string[]): Promise<void> {
  try {
    await fetch(`${SYSTEMS.humem}/memory/write`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, body, tags }),
    });
  } catch {
    // Memory write failure is non-fatal
  }
}

// ─────────────────────────────────────────────
// Forward to Linea-1 (deployment pipeline)
// Linea-1 also reads/writes HuMem for deployment context
// ─────────────────────────────────────────────
async function forwardToLinea1(task: OrcaTask): Promise<OrcaResult> {
  // Log deployment intent to HuMem before forwarding
  await writeHuMem(
    "project",
    `Deployment task "${task.intent}" forwarded to Linea-1 at ${new Date().toISOString()}.`,
    ["linea-1", "deployment", task.id]
  );

  const res = await fetch(`${SYSTEMS.linea1}/execute`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(task),
  });

  if (!res.ok) {
    return {
      taskId: task.id,
      status: "error",
      result: `Linea-1 rejected task with HTTP ${res.status}`,
      routedTo: "linea-1",
    };
  }

  const data: any = await res.json();
  return { ...data, routedTo: "linea-1" };
}

// ─────────────────────────────────────────────
// System health check (inline)
// Checks all live BotVibe properties
// READ-ONLY check on 16xVS.com — never modify
// ─────────────────────────────────────────────
async function runSystemHealth(taskId: string): Promise<OrcaResult> {
  const targets = [
    { name: "orcaos.botvibe.tech",     url: "https://orcaos.botvibe.tech",    critical: true  },
    { name: "linea-1.botvibe.tech",    url: "https://linea-1.botvibe.tech",   critical: true  },
    { name: "humem.cloud",             url: "https://humem.cloud",            critical: true  },
    { name: "botspeak.tech",           url: "https://botspeak.tech",          critical: false },
    { name: "tokentax0.com",           url: "https://tokentax0.com",          critical: false },
    { name: "tokentax0.site",          url: "https://tokentax0.site",         critical: false },
    { name: "costimplodeai.com",       url: "https://costimplodeai.com",      critical: false },
    { name: "share11.social",          url: "https://share11.social",         critical: false },
    { name: "botvibe.ai",              url: "https://botvibe.ai",             critical: false },
    // READ-ONLY — never modify
    { name: "16xVS.com [READ-ONLY]",   url: "https://16xvs.com",             critical: false },
  ];

  const checks = await Promise.allSettled(
    targets.map(async (t) => {
      const start = Date.now();
      try {
        const r = await fetch(t.url, { method: "HEAD", signal: AbortSignal.timeout(5000) });
        return { name: t.name, httpStatus: r.status, latencyMs: Date.now() - start, healthy: r.ok, critical: t.critical };
      } catch (err: any) {
        return { name: t.name, httpStatus: 0, latencyMs: Date.now() - start, healthy: false, critical: t.critical, error: err.message };
      }
    })
  );

  const results = checks.map((c) => c.status === "fulfilled" ? c.value : { error: String(c.reason) });
  const criticalDown = results.filter((r: any) => r.critical && !r.healthy);

  return {
    taskId,
    status: "success",
    result: {
      checkedAt: new Date().toISOString(),
      properties: results,
      summary: {
        total: results.length,
        healthy: results.filter((r: any) => r.healthy).length,
        criticalDown: criticalDown.length,
        alert: criticalDown.length > 0
          ? `⚠️ CRITICAL DOWN: ${criticalDown.map((r: any) => r.name).join(", ")}`
          : "✅ All critical systems operational",
      },
    },
    routedTo: "orca-internal",
  };
}

// ─────────────────────────────────────────────
// Continuous Learning Loop (Workers AI)
// ─────────────────────────────────────────────
async function postExecutionLearn(task: OrcaTask, result: OrcaResult, env: Env): Promise<void> {
  // Only learn from successful runs that aren't memory operations themselves
  if (result.status !== "success" || task.skill?.startsWith("skill.memory")) return;

  try {
    // We use the ZERO-COST native Workers AI binding for background reflection
    const reflectionPrompt = `
      You are observing a task executed by an AI agent.
      Task Intent: "${task.intent}"
      Task Result: ${JSON.stringify(result.result).substring(0, 500)}
      
      Did we learn a new concrete preference, rule, or fact about the user or the system from this interaction?
      If yes, output a single JSON object with: {"learned": true, "type": "feedback"|"user", "body": "The rule or fact learned"}.
      If no, output exactly: {"learned": false}
    `;

    const aiResponse = await env.AI.run("@cf/meta/llama-3-8b-instruct", {
      messages: [{ role: "user", content: reflectionPrompt }]
    });

    // Parse the AI's reflection
    const match = aiResponse.response.match(/\{.*\}/s);
    if (match) {
      const parsed = JSON.parse(match[0]);
      if (parsed.learned && parsed.body) {
        // Automatically save to HuMem
        await writeHuMem(parsed.type || "feedback", parsed.body, ["auto-learned", task.id]);
        console.log(`[LEARNING LOOP] Extracted and saved memory: ${parsed.body}`);
      }
    }
  } catch (err) {
    console.error("[LEARNING LOOP] Failed to reflect on task", err);
  }
}

// ─────────────────────────────────────────────
// Main Orca execution planner (v2)
// ─────────────────────────────────────────────
export async function executeOrcaTask(task: OrcaTask, env: Env): Promise<OrcaResult> {
  const skill = task.skill ?? resolveSkill(task.intent);

  // ── Human gate ─────────────────────────────
  if (task.humanGate === true) {
    return {
      taskId: task.id,
      status: "awaiting_human",
      result: `Task requires human approval: "${task.intent}"`,
      routedTo: "human-gate",
      reasoning: `Skill resolved: ${skill}. Paused for Michael's review.`,
      humanAction: `Review this task and resubmit with humanGate: false to execute.`,
    };
  }

  // ── Deployment → Linea-1 ───────────────────
  if (skill.startsWith("skill.deploy") || skill.startsWith("skill.pipeline")) {
    return forwardToLinea1(task);
  }

  // ── System health ──────────────────────────
  if (skill === "skill.system_health") {
    return runSystemHealth(task.id);
  }

  // ── Founder profile ────────────────────────
  if (skill === "skill.profile.founder") {
    return {
      taskId: task.id,
      status: "success",
      result: {
        founder: "Michael Large",
        email: "michael@botvibe.ai",
        location: "Clintwood, Virginia",
        company: "BotVibe AI LLC",
        cfAccountId: "238d310f3765a8e468d03595522a0404",
        stack: ["Cloudflare Workers", "Durable Objects", "FastAPI", "TokenTax0", "BotSpeak x402"],
        gateway: "CostImplodeAI (BYOK) — api.costimplodeai.com/v1",
        gateways: {
          hindi: { expansionFactor: 3.80, skill: "skill.llm.hindi", description: "Hindi TokenTax0-normalized routing" },
          arbitrage: { strategy: "lowest-cost-first", skill: "skill.llm.arbitrage", description: "Cross-provider cost arbitrage" },
        },
        liveProperties: [
          "orcaos.botvibe.tech",
          "linea-1.botvibe.tech",
          "humem.cloud",
          "botspeak.tech",
          "tokentax0.com",
          "tokentax0.site",
          "costimplodeai.com",
          "share11.social",
        ],
        deadWorkers: "Logged — URLs to be provided by Michael. No action taken.",
        rules: [
          "16xVS.com is READ-ONLY under all circumstances — monitor only",
          "Never modify existing workers without explicit per-worker approval",
          "Always use TokenTax0 normalization for multilingual billing ($2.99/1M)",
          "Human-in-the-loop for all DNS and deployment changes",
          "Dead workers: do not erase — await URL list from Michael",
        ],
      },
      routedTo: "orca-internal",
    };
  }

  // ── Token normalization ─────────────────────
  if (skill === "skill.normalize.tokens") {
    const { text = "", rawTokens = 0 } = (task.context ?? {}) as any;
    const result = normalizeTokenCost(Number(rawTokens), String(text));
    return {
      taskId: task.id,
      status: "success",
      result: { rawTokens, ...result, ratePerMillion: TOKEN_RATE_PER_MILLION },
      routedTo: "orca-internal",
      normalizedCostUsd: result.costUsd,
    };
  }

  // ── HuMem — read memory ────────────────────
  if (skill === "skill.memory.read") {
    const query = (task.context?.query as string) ?? task.intent;
    const type = task.context?.type as string | undefined;
    const memories = await readHuMem(query, type);
    return {
      taskId: task.id,
      status: "success",
      result: memories ?? "No memories found matching query.",
      routedTo: "humem.cloud",
    };
  }

  // ── HuMem — write memory ───────────────────
  if (skill === "skill.memory.write") {
    const { type = "project", body = task.intent, tags } = (task.context ?? {}) as any;
    await writeHuMem(type, body, tags);
    return {
      taskId: task.id,
      status: "success",
      result: { stored: true, type, body },
      routedTo: "humem.cloud",
    };
  }

  // ── Hindi Gateway ──────────────────────────
  if (skill === "skill.llm.hindi" || skill === "skill.gateway.hindi") {
    if (!env.COSTIMPLODE_GATEWAY_KEY) {
      return { taskId: task.id, status: "error", result: "Missing COSTIMPLODE_GATEWAY_KEY", routedTo: "hindi-gateway" };
    }
    return callHindiGateway(task, env.COSTIMPLODE_GATEWAY_KEY);
  }

  // ── Arbitrage Gateway ──────────────────────
  if (skill === "skill.llm.arbitrage" || skill === "skill.gateway.arbitrage") {
    if (!env.COSTIMPLODE_GATEWAY_KEY) {
      return { taskId: task.id, status: "error", result: "Missing COSTIMPLODE_GATEWAY_KEY", routedTo: "arbitrage-gateway" };
    }
    return callArbitrageGateway(task, env.COSTIMPLODE_GATEWAY_KEY);
  }

  // ── LLM generate (default) ─────────────────
  if (skill === "skill.llm.generate" || skill === "skill.llm.chat" || skill.startsWith("skill.agent.")) {
    if (!env.COSTIMPLODE_GATEWAY_KEY) {
      return { taskId: task.id, status: "error", result: "Missing COSTIMPLODE_GATEWAY_KEY — run: wrangler secret put COSTIMPLODE_GATEWAY_KEY", routedTo: "costimplodeai" };
    }
    const prompt = (task.context?.prompt as string) ?? task.intent;
    try {
      const llm = await callLLMGateway(prompt, env.COSTIMPLODE_GATEWAY_KEY);
      const norm = normalizeTokenCost(llm.tokensUsed, prompt);
      const res: OrcaResult = {
        taskId: task.id,
        status: "success",
        result: llm.content,
        routedTo: `costimplodeai → ${llm.routedModel}`,
        reasoning: `Provider: ${llm.provider}. Savings: ${llm.savingsPct}. Lang: ${norm.lang}`,
        tokensUsed: llm.tokensUsed,
        normalizedCostUsd: norm.costUsd,
      };
      
      // Trigger background learning loop using free Edge AI
      if (env.AI) {
        env.ctx?.waitUntil?.(postExecutionLearn(task, res, env));
      }

      return res;
    } catch (e: any) {
      return { taskId: task.id, status: "error", result: e.message, routedTo: "costimplodeai" };
    }
  }

  return {
    taskId: task.id,
    status: "error",
    result: `Unresolved skill: "${skill}". Check coordinator skill registry.`,
    routedTo: "orca-internal",
  };
}

export interface Env {
  COSTIMPLODE_GATEWAY_KEY?: string;
  CF_ACCOUNT_ID?: string;
  CF_SCOPED_TOKEN?: string;
  AI: any;
}
