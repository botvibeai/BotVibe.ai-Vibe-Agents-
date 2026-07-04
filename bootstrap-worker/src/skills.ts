/**
 * BotVibe.ai — Skills Runtime
 * Each skill is a discrete, callable unit of capability.
 * Orca resolves skill names → executes the right handler.
 */

import { AgentTask, AgentResult } from "./coordinator";

// ─────────────────────────────────────────────
// SKILL: System Health Monitor
// Monitors all BotVibe.ai properties.
// RULE: 16xVS.com is read-only. Never modify.
// ─────────────────────────────────────────────
export async function skillSystemHealth(_task: AgentTask): Promise<AgentResult> {
  const endpoints = [
    { name: "linea-1", url: "https://linea-1.botvibe.tech" },
    { name: "orcaos", url: "https://orcaos.botvibe.tech" },
    { name: "humem", url: "https://humem.cloud" },
    { name: "botspeak", url: "https://botspeak.tech" },
    { name: "tokentax0_site", url: "https://tokentax0.site" },
    { name: "tokentax0_com", url: "https://tokentax0.com" },
    { name: "costimplodeai", url: "https://costimplodeai.com" },
    { name: "share11", url: "https://share11.social" },
    {
      name: "16xVS_com",
      url: "https://16xvs.com",
      readonly: true,
      note: "MONITOR ONLY — DO NOT MODIFY UNDER ANY CIRCUMSTANCES",
    },
  ];

  const results = await Promise.allSettled(
    endpoints.map(async (ep) => {
      const start = Date.now();
      const res = await fetch(ep.url, { method: "HEAD" });
      return {
        name: ep.name,
        status: res.status,
        latencyMs: Date.now() - start,
        readonly: (ep as any).readonly ?? false,
        note: (ep as any).note,
        healthy: res.ok,
      };
    })
  );

  const report = results.map((r) =>
    r.status === "fulfilled" ? r.value : { name: "unknown", error: r.reason }
  );

  const unhealthy = report.filter((r: any) => !r.healthy && !r.error);

  return {
    taskId: _task.id,
    status: unhealthy.length === 0 ? "success" : "pending_human_review",
    result: report,
    executedBy: "skills-runtime",
  };
}

// ─────────────────────────────────────────────
// SKILL: Founder Profile Reader
// Returns the founder memory profile for context-aware agent behavior.
// ─────────────────────────────────────────────
export async function skillFounderProfile(_task: AgentTask): Promise<AgentResult> {
  // In production this is fetched from HuMem / Orca's Durable Object storage
  const profile = {
    founder: "Michael",
    email: "michael@botvibe.ai",
    preferences: [
      "Zero-trust Cloudflare Workers over VMs",
      "Modular skills over monolithic agents",
      "Human-in-the-loop for high-risk ops",
      "TokenTax0 normalization on all AI billing",
      "16xVS.com is sacred — read-only at all times",
    ],
    risk_tolerance: "medium",
    style: "Direct. Fast. Premium quality. No placeholders.",
    blind_spots: [
      "Always confirm before modifying existing workers",
      "Verify domain routing before DNS changes",
    ],
  };

  return {
    taskId: _task.id,
    status: "success",
    result: profile,
    executedBy: "skills-runtime",
  };
}

// ─────────────────────────────────────────────
// SKILL: Token Normalization (inline fast-path)
// Mirrors the token-proxy/main.py logic for edge execution.
// ─────────────────────────────────────────────
const EXPANSION_FACTORS: Record<string, number> = {
  en: 1.00,
  hi: 3.80,
  ar: 3.40,
  ru: 2.20,
  ja: 2.50,
};

function detectScript(text: string): string {
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  if (/[\u0600-\u06FF]/.test(text)) return "ar";
  if (/[\u0400-\u04FF]/.test(text)) return "ru";
  if (/[\u3040-\u30FF\u4E00-\u9FFF]/.test(text)) return "ja";
  return "en";
}

export async function skillNormalizeTokens(task: AgentTask): Promise<AgentResult> {
  const { text, rawTokens } = task.payload as { text: string; rawTokens: number };
  const lang = detectScript(text);
  const factor = EXPANSION_FACTORS[lang] ?? 1.0;
  const normalizedTokens = Math.ceil(rawTokens / factor);
  const costUsd = (normalizedTokens * 2.99) / 1_000_000;

  return {
    taskId: task.id,
    status: "success",
    result: {
      rawTokens,
      normalizedTokens,
      language: lang,
      expansionFactor: factor,
      costUsd: costUsd.toFixed(8),
    },
    executedBy: "skills-runtime",
    tokensUsed: rawTokens,
    normalizedCost: costUsd,
  };
}

// ─────────────────────────────────────────────
// SKILL: Worker Deploy (via Linea-1)
// Sends a deployment plan to the Linea-1 assembly pipeline.
// ─────────────────────────────────────────────
export async function skillDeployWorker(task: AgentTask): Promise<AgentResult> {
  const { workerName, scriptContent, routes } = task.payload as {
    workerName: string;
    scriptContent: string;
    routes: string[];
  };

  const linea1Url = "https://linea-1.botvibe.tech";

  const res = await fetch(`${linea1Url}/deploy`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ workerName, scriptContent, routes, requestedBy: "orca-swarm" }),
  });

  if (!res.ok) {
    return {
      taskId: task.id,
      status: "pending_human_review",
      result: `Linea-1 deployment rejected with status ${res.status}. Human review required before retry.`,
      executedBy: "skills-runtime",
    };
  }

  const data = await res.json();
  return {
    taskId: task.id,
    status: "success",
    result: data,
    executedBy: "skills-runtime",
  };
}

// Skill registry map — used by the agent runtime to resolve skill names
export const SKILL_HANDLERS: Record<
  string,
  (task: AgentTask) => Promise<AgentResult>
> = {
  "skill.system_health": skillSystemHealth,
  "skill.profile.founder": skillFounderProfile,
  "skill.normalize.tokens": skillNormalizeTokens,
  "skill.deploy.worker": skillDeployWorker,
};
