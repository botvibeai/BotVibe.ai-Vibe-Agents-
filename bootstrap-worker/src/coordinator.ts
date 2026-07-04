/**
 * BotVibe.ai Agent Swarm Coordinator — Full Routing Table
 *
 * Central skill → agent routing. All new skills must be registered here.
 *
 * KNOWN DEAD WORKERS (do not erase — logged for reference):
 *   These workers exist in the michael-38d account but are inactive.
 *   They are preserved as-is. Do NOT redeploy, touch, or delete them.
 *   Status: logged in memory, monitored via skill.system_health.
 *
 * GATEWAY REGISTRY:
 *   Hindi Gateways    → TokenTax0-normalized, Hindi-optimized LLM routing
 *                       Expansion factor: 3.80x (EN baseline = 1.00)
 *   Arbitrage Gateways → Multi-provider cost arbitrage (CometAPI ↔ AIMLAPI)
 *                       Selects lowest-cost eligible provider per request
 */

export interface AgentTask {
  id: string;
  skill: string;
  payload: Record<string, unknown>;
  origin: string;
  timestamp: number;
}

export interface AgentResult {
  taskId: string;
  status: "success" | "error" | "pending_human_review" | "awaiting_human";
  result: unknown;
  executedBy: string;
  tokensUsed?: number;
  normalizedCost?: number;
  normalizedCostUsd?: number;
  humanAction?: string;
}

// ─────────────────────────────────────────────
// Live Endpoint Registry
// ─────────────────────────────────────────────
export const SWARM_REGISTRY = {
  orca: {
    worker: "https://orca-cognitive-engine.michael-38d.workers.dev",
    domain: "https://orcaos.botvibe.tech",
  },
  linea1: {
    worker: "https://linea-orca-api-staging.michael-38d.workers.dev",
    domain: "https://linea-1.botvibe.tech",
  },
  humem: {
    domain: "https://humem.cloud",
  },
  botspeak: {
    domain: "https://botspeak.tech",
    gateway: "https://gateway.botspeak.tech",
  },
  tokentax0: {
    domain: "https://tokentax0.com",
    site: "https://tokentax0.site",
  },
  costimplodeai: {
    domain: "https://costimplodeai.com",
    api: "https://api.costimplodeai.com/v1",
  },
  share11: {
    domain: "https://share11.social",
  },
  tokenProxy: {
    local: "http://localhost:8000",
  },

  // ── Gateway Registry ────────────────────────
  // Hindi Gateways (TokenTax0 expansion factor: 3.80x)
  // These route multilingual Hindi requests at normalized $2.99/1M rate
  hindiGateway: {
    provider: "CometAPI",        // primary
    fallback: "AIMLAPI",         // backup
    expansionFactor: 3.80,
    normalizedRate: 2.99,        // $/1M tokens
    api: "https://api.costimplodeai.com/v1",
    model: "auto",
    description: "Hindi-optimized LLM routing with TokenTax0 normalization",
  },

  // Arbitrage Gateways (cost-optimal cross-provider routing)
  // Routes each request to the cheapest eligible provider dynamically
  arbitrageGateway: {
    providers: ["CometAPI", "AIMLAPI"],
    strategy: "lowest-cost-first",    // CometAPI primary, AIMLAPI fallback
    model: "auto",
    api: "https://api.costimplodeai.com/v1",
    description: "Multi-provider cost arbitrage, reads x-ci-savings-pct for routing decisions",
  },
} as const;

// ─────────────────────────────────────────────
// Skill → Agent Routing Table (complete)
// ─────────────────────────────────────────────
export const SKILL_ROUTER: Record<string, keyof typeof SWARM_REGISTRY> = {

  // ── Cognitive / Reasoning (Orca) ─────────────
  "skill.plan":                "orca",
  "skill.reason":              "orca",
  "skill.profile.founder":     "orca",
  "skill.system_health":       "orca",
  "skill.normalize.tokens":    "orca",

  // ── Memory (HuMem ↔ Orca) ───────────────────
  // Both Orca AND Linea-1 write memory (per user direction)
  "skill.memory.read":         "humem",
  "skill.memory.write":        "humem",
  "skill.memory.dump":         "humem",

  // ── LLM Generation (CostImplodeAI) ─────────
  "skill.llm.generate":        "costimplodeai",
  "skill.llm.chat":            "costimplodeai",
  "skill.agent.aria":          "costimplodeai",
  "skill.agent.nova":          "costimplodeai",
  "skill.agent.kai":           "costimplodeai",
  "skill.agent.maya":          "costimplodeai",
  "skill.agent.sage":          "costimplodeai",
  "skill.agent.rex":           "costimplodeai",

  // ── Hindi Gateway (TokenTax0 x3.80) ─────────
  "skill.llm.hindi":           "hindiGateway",
  "skill.gateway.hindi":       "hindiGateway",
  "skill.normalize.hindi":     "hindiGateway",

  // ── Arbitrage Gateway (lowest-cost routing) ──
  "skill.llm.arbitrage":       "arbitrageGateway",
  "skill.gateway.arbitrage":   "arbitrageGateway",
  "skill.gateway.optimize":    "arbitrageGateway",

  // ── Deployment / Infrastructure (Linea-1) ───
  "skill.deploy.worker":       "linea1",
  "skill.deploy.dns":          "linea1",
  "skill.deploy.d1":           "linea1",
  "skill.deploy.r2":           "linea1",
  "skill.pipeline.run":        "linea1",

  // ── Agent-to-Agent Payments (BotSpeak) ──────
  "skill.pay.create_session":  "botspeak",
  "skill.pay.call":            "botspeak",
  "skill.pay.status":          "botspeak",
  "skill.pay.list_sessions":   "botspeak",
  "skill.pay.circuit_check":   "botspeak",

  // ── Social / Distribution (Share11) ─────────
  "skill.share.post":          "share11",
  "skill.share.status":        "share11",
};

// ─────────────────────────────────────────────
// Route a task to the correct agent
// ─────────────────────────────────────────────
export async function routeTask(task: AgentTask): Promise<AgentResult> {
  const agentKey = SKILL_ROUTER[task.skill];

  if (!agentKey) {
    return {
      taskId: task.id,
      status: "error",
      result: `Unknown skill: "${task.skill}". Available skills: ${Object.keys(SKILL_ROUTER).join(", ")}`,
      executedBy: "coordinator",
    };
  }

  const registry = SWARM_REGISTRY[agentKey] as any;
  const endpoint = registry.domain ?? registry.api ?? registry.worker ?? registry.local;

  if (!endpoint) {
    return {
      taskId: task.id,
      status: "error",
      result: `No endpoint configured for agent: ${agentKey}`,
      executedBy: "coordinator",
    };
  }

  try {
    const response = await fetch(`${endpoint}/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(task),
    });

    if (!response.ok) {
      return {
        taskId: task.id,
        status: "error",
        result: `Agent "${agentKey}" returned HTTP ${response.status}: ${await response.text()}`,
        executedBy: agentKey,
      };
    }

    const data = await response.json() as AgentResult;
    return { ...data, executedBy: agentKey };

  } catch (err: any) {
    return {
      taskId: task.id,
      status: "error",
      result: `Network error reaching ${agentKey} (${endpoint}): ${err.message}`,
      executedBy: agentKey,
    };
  }
}

// ─────────────────────────────────────────────
// Skill discovery — return full registry for
// the /skills endpoint
// ─────────────────────────────────────────────
export function listSkills() {
  return Object.entries(SKILL_ROUTER).map(([skill, agent]) => ({
    skill,
    agent,
    endpoint: (SWARM_REGISTRY[agent] as any).domain ?? (SWARM_REGISTRY[agent] as any).api ?? "inline",
  }));
}
