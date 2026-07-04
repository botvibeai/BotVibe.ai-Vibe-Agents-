/**
 * HuMem — Human Memory Skill
 * Persistent, typed episodic memory for the BotVibe.ai founder companion agent.
 * 
 * Hosted at: humem.cloud
 * Architecture: Cloudflare Durable Objects (persistent KV storage per user)
 * 
 * Memory Types (informed by Claude Cowork memory taxonomy):
 * 
 * [user]      → Who Michael is, preferences, expertise, communication style
 * [feedback]  → Rules from corrections AND confirmations (Rule → Why → How to apply)
 * [project]   → Current state of BotVibe work, decisions, deployments, deadlines
 * [reference] → Where things live: worker names, endpoints, secret names, domain maps
 */

import { AgentTask, AgentResult } from "./coordinator";

export type MemoryType = "user" | "feedback" | "project" | "reference";

export interface MemoryEntry {
  id: string;
  type: MemoryType;
  body: string;
  tags?: string[];
  createdAt: number;
  updatedAt: number;
}

export interface MemoryWritePayload {
  type: MemoryType;
  body: string;
  tags?: string[];
}

export interface MemoryReadPayload {
  query?: string;
  type?: MemoryType;
  limit?: number;
}

// ─────────────────────────────────────────────
// Founder Memory Seed
// Pre-loaded on first boot — everything Orca
// already knows about Michael
// ─────────────────────────────────────────────
export const FOUNDER_MEMORY_SEED: MemoryEntry[] = [
  {
    id: "user-001",
    type: "user",
    body: `Michael Large is the founder of BotVibe AI LLC, based in Clintwood, Virginia.
Email: michael@botvibe.ai. He builds practical AI infrastructure tools for founders and small teams.
His stack is Cloudflare Workers + Durable Objects (edge-first, no VMs).
He prefers TypeScript for workers and Python for data/proxy layers.
He communicates directly — no padding, no fluff, no re-summarizing what he can already see.`,
    tags: ["founder", "identity", "location", "stack"],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: "feedback-001",
    type: "feedback",
    body: `Rule: Never modify 16xVS.com — not DNS, not Workers, not config. READ-ONLY at all levels.
Why: It is a critical existing property that must not be disrupted under any circumstances.
How to apply: Health checks only. If it goes down, alert Michael immediately but take no action.`,
    tags: ["16xvs", "safety", "read-only"],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: "feedback-002",
    type: "feedback",
    body: `Rule: Do not make changes to other workers without explicit per-worker approval.
Why: Michael has a live production environment. Unreviewed changes could break existing services.
How to apply: Always surface a plan and wait for humanGate: false confirmation before any deployment.`,
    tags: ["workers", "safety", "human-gate"],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: "feedback-003",
    type: "feedback",
    body: `Rule: Always normalize AI token costs via TokenTax0 — report both raw and normalized tokens.
Why: Michael's products (TokenTax0, CostImplodeAI) are built around this billing philosophy.
How to apply: Any LLM call via CostImplodeAI must also compute normalizedCostUsd at $2.99/1M.`,
    tags: ["billing", "tokentax0", "costimplodeai"],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: "reference-001",
    type: "reference",
    body: `Worker registry (live as of 2026-07-02):
- orca-cognitive-engine → https://orca-cognitive-engine.michael-38d.workers.dev / orcaos.botvibe.tech
- linea-orca-api-staging → https://linea-orca-api-staging.michael-38d.workers.dev / linea-1.botvibe.tech
- humem.cloud → live worker
- share11.social → live worker
- botspeak.tech → live worker`,
    tags: ["workers", "domains", "endpoints"],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: "reference-002",
    type: "reference",
    body: `CostImplodeAI gateway: api.costimplodeai.com/v1 — OpenAI-compatible BYOK.
Primary provider: AIMLAPI. Secondary: Native1API (coming soon).
Agent personas: Aria (welcome), Nova (onboarding), Kai (technical), Maya (support), Sage (sales), Rex (escalation).
Presale tiers: $39 (3mo), $99 (5yr), $399 (lifetime), $999 (founder setup).`,
    tags: ["costimplodeai", "gateway", "agents", "pricing"],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: "reference-003",
    type: "reference",
    body: `TokenTax0 platform: tokentax0.com / tokentax0.site
Rate: $2.99 / 1M normalized tokens. 100k free dev tokens/month included.
Packs: 10M → $29.99, 35M → $89.99, 100M → $249.99.
Primary provider: CometAPI. Backup: AIMLAPI.
Expansion factors: EN=1.00, HI=3.80, AR=3.40, RU=2.20, JA=2.50.`,
    tags: ["tokentax0", "pricing", "normalization", "providers"],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: "project-001",
    type: "project",
    body: `BotVibe 2050 scaffold completed: 2026-07-02.
Components built: frontend (Vite/React), bootstrap-worker (Cloudflare DO + skill router),
orca/ (cognitive engine + system prompt), linea-1/ (assembly pipeline), token-proxy/ (FastAPI TokenTax0),
skills/ (registry + loader + health + founder profile schemas), reference/ (CF guide + system prompts index).
Next: Deploy orca and linea-1 workers via wrangler, set COSTIMPLODE_GATEWAY_KEY and CF_SCOPED_TOKEN secrets.`,
    tags: ["botvibe-2050", "scaffold", "status", "next-steps"],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
];

// ─────────────────────────────────────────────
// In-memory store (edge-local)
// In production: backed by HuMem Durable Object at humem.cloud
// ─────────────────────────────────────────────
const MEMORY_STORE = new Map<string, MemoryEntry>(
  FOUNDER_MEMORY_SEED.map((e) => [e.id, e])
);

function generateId(type: MemoryType): string {
  return `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function scoreMatch(entry: MemoryEntry, query: string): number {
  const q = query.toLowerCase();
  const body = entry.body.toLowerCase();
  const tags = (entry.tags ?? []).join(" ").toLowerCase();
  let score = 0;
  const words = q.split(/\s+/);
  for (const word of words) {
    if (body.includes(word)) score += 2;
    if (tags.includes(word)) score += 3;
  }
  return score;
}

// ─────────────────────────────────────────────
// Skill: Write a memory entry
// ─────────────────────────────────────────────
export async function skillMemoryWrite(task: AgentTask): Promise<AgentResult> {
  const payload = task.payload as MemoryWritePayload;
  if (!payload.type || !payload.body) {
    return {
      taskId: task.id,
      status: "error",
      result: "Memory write requires 'type' and 'body'",
      executedBy: "humem",
    };
  }

  const entry: MemoryEntry = {
    id: generateId(payload.type),
    type: payload.type,
    body: payload.body,
    tags: payload.tags ?? [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  MEMORY_STORE.set(entry.id, entry);

  // In production: POST to humem.cloud/memory/write
  // const res = await fetch("https://humem.cloud/memory/write", {
  //   method: "POST",
  //   headers: { "Content-Type": "application/json" },
  //   body: JSON.stringify(entry),
  // });

  return {
    taskId: task.id,
    status: "success",
    result: { stored: entry.id, type: entry.type },
    executedBy: "humem",
  };
}

// ─────────────────────────────────────────────
// Skill: Read memory entries
// ─────────────────────────────────────────────
export async function skillMemoryRead(task: AgentTask): Promise<AgentResult> {
  const payload = task.payload as MemoryReadPayload;
  const { query, type, limit = 5 } = payload ?? {};

  let entries = Array.from(MEMORY_STORE.values());

  // Filter by type if specified
  if (type) {
    entries = entries.filter((e) => e.type === type);
  }

  // Score and rank by query relevance
  if (query) {
    entries = entries
      .map((e) => ({ ...e, _score: scoreMatch(e, query) }))
      .filter((e: any) => e._score > 0)
      .sort((a: any, b: any) => b._score - a._score)
      .map(({ _score, ...e }: any) => e);
  } else {
    // Default: return most recent
    entries = entries.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  return {
    taskId: task.id,
    status: "success",
    result: entries.slice(0, limit),
    executedBy: "humem",
  };
}

// ─────────────────────────────────────────────
// Skill: Dump all memory (for debugging / export)
// ─────────────────────────────────────────────
export async function skillMemoryDump(task: AgentTask): Promise<AgentResult> {
  const allEntries: Record<string, MemoryEntry[]> = {
    user: [],
    feedback: [],
    project: [],
    reference: [],
  };

  for (const entry of MEMORY_STORE.values()) {
    allEntries[entry.type].push(entry);
  }

  return {
    taskId: task.id,
    status: "success",
    result: allEntries,
    executedBy: "humem",
  };
}
