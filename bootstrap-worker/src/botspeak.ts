/**
 * BotSpeak — Agent-to-Agent Payment Skill
 *
 * BotSpeak.tech: Stateful One-Click Connector for Autonomous AI Agents
 * Solves x402 stateless barrier via:
 *  - Session Pre-Authorization (SPA) via EIP-712
 *  - High-Speed Off-Chain Credit Ledger (<5ms, SQLite WAL)
 *  - Asynchronous Batch Settlement (EIP-3009, Base / Solana)
 *  - Semantic Wallet Routing + AI Token Compression (up to 70% savings)
 *  - Dynamic Spend Circuit-Breakers
 *
 * Pricing:
 *  - Free: 0.50% take-rate, shared proxy
 *  - Team: $49/mo — spend circuit-breakers, semantic routing, real-time dashboards
 *  - Enterprise: $499/mo — OFAC escrow, multi-chain, immutable metering log
 *
 * Gateway: https://gateway.botspeak.tech/proxy/<gateway-id>
 *
 * Integration:
 *  Orca uses BotSpeak to make agent-to-agent payments when a skill invocation
 *  incurs a micro-fee (e.g. hitting a paid external API via x402).
 *  The swarm signs a session pre-authorization once per task batch,
 *  then debits each downstream API call against the session ledger.
 */

import { AgentTask, AgentResult } from "./coordinator";

export interface BotSpeakSession {
  sessionId: string;
  gatewayUrl: string;
  targetUrl: string;
  network: "Base Network" | "Solana Network" | "Ethereum L2";
  stablecoin: "USDC" | "EURC";
  costPerCall: number;   // in USD
  sessionCap: number;    // max spend per session in USD
  spentSoFar: number;    // off-chain ledger running total
  expiresAt: number;     // unix ms
  status: "active" | "exhausted" | "expired";
}

export interface BotSpeakGatewayConfig {
  targetUrl: string;
  costPerCall: number;
  sessionCap: number;
  network?: BotSpeakSession["network"];
  stablecoin?: BotSpeakSession["stablecoin"];
}

// In-memory session store (edge-local)
// In production: Cloudflare Durable Object at botspeak.tech
const SESSION_STORE = new Map<string, BotSpeakSession>();

function generateSessionId(): string {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return "0x" + Array.from(arr).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ─────────────────────────────────────────────
// Skill: Create a new BotSpeak payment session
//
// Equivalent to clicking "Enable x402 Sessions (1-Click)"
// on botspeak.tech. Provisions the session pre-authorization.
// ─────────────────────────────────────────────
export async function skillBotSpeakCreateSession(task: AgentTask): Promise<AgentResult> {
  const cfg = task.payload as BotSpeakGatewayConfig;

  if (!cfg.targetUrl || !cfg.costPerCall || !cfg.sessionCap) {
    return {
      taskId: task.id,
      status: "error",
      result: "BotSpeak session requires targetUrl, costPerCall, and sessionCap",
      executedBy: "botspeak",
    };
  }

  const sessionId = generateSessionId();
  const gatewayId = `api-${sessionId.slice(2, 10)}`;
  const gatewayUrl = `https://gateway.botspeak.tech/proxy/${gatewayId}`;

  // EIP-712 SPA payload (for reference / logging)
  const eip712Payload = {
    primaryType: "SessionPreAuthorization",
    domain: {
      name: "BotSpeak Session Gateway",
      version: "2.0.0",
      chainId: cfg.network === "Solana Network" ? 900 : 8453, // Base Mainnet = 8453
    },
    message: {
      sessionID: sessionId,
      client: "orca-swarm-agent",
      merchant: cfg.targetUrl,
      spendingLimit: Math.round(cfg.sessionCap * 1_000_000).toString(), // USDC 6 decimals
      expirationTimestamp: Math.floor(Date.now() / 1000) + 3600, // 1hr TTL
    },
  };

  const session: BotSpeakSession = {
    sessionId,
    gatewayUrl,
    targetUrl: cfg.targetUrl,
    network: cfg.network ?? "Base Network",
    stablecoin: cfg.stablecoin ?? "USDC",
    costPerCall: cfg.costPerCall,
    sessionCap: cfg.sessionCap,
    spentSoFar: 0,
    expiresAt: Date.now() + 3_600_000, // 1hr
    status: "active",
  };

  SESSION_STORE.set(sessionId, session);

  // In production: POST to https://botspeak.tech/api/sessions
  // const res = await fetch("https://botspeak.tech/api/sessions", {
  //   method: "POST",
  //   headers: { "Content-Type": "application/json" },
  //   body: JSON.stringify({ config: cfg, eip712: eip712Payload }),
  // });

  return {
    taskId: task.id,
    status: "success",
    result: {
      sessionId,
      gatewayUrl,
      eip712Payload,
      session: { ...session, _store: undefined },
    },
    executedBy: "botspeak",
  };
}

// ─────────────────────────────────────────────
// Skill: Make a metered API call via BotSpeak
//
// Routes the HTTP call through the BotSpeak gateway proxy,
// deducting cost from the session off-chain ledger.
// Enforces circuit-breaker: blocks if session cap reached.
// ─────────────────────────────────────────────
export async function skillBotSpeakCall(task: AgentTask): Promise<AgentResult> {
  const { sessionId, method = "POST", body, headers = {} } = task.payload as {
    sessionId: string;
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
  };

  const session = SESSION_STORE.get(sessionId);

  if (!session) {
    return {
      taskId: task.id,
      status: "error",
      result: `No session found for ID: ${sessionId}`,
      executedBy: "botspeak",
    };
  }

  // Circuit-breaker: session cap check
  if (session.spentSoFar + session.costPerCall > session.sessionCap) {
    session.status = "exhausted";
    SESSION_STORE.set(sessionId, session);
    return {
      taskId: task.id,
      status: "error",
      result: {
        error: "CIRCUIT_BREAKER_TRIGGERED",
        message: `Session spending cap $${session.sessionCap} reached. Spent: $${session.spentSoFar.toFixed(6)}`,
        session: { sessionId, status: "exhausted", spentSoFar: session.spentSoFar },
      },
      executedBy: "botspeak",
    };
  }

  // Expiry check
  if (Date.now() > session.expiresAt) {
    session.status = "expired";
    SESSION_STORE.set(sessionId, session);
    return {
      taskId: task.id,
      status: "error",
      result: "Session expired. Create a new session.",
      executedBy: "botspeak",
    };
  }

  try {
    const res = await fetch(session.gatewayUrl, {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-BotSpeak-Session": sessionId,
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    // Deduct cost from off-chain ledger (<5ms)
    session.spentSoFar += session.costPerCall;
    if (session.spentSoFar >= session.sessionCap) {
      session.status = "exhausted";
    }
    SESSION_STORE.set(sessionId, session);

    const responseData = res.ok ? await res.json() : await res.text();

    return {
      taskId: task.id,
      status: "success",
      result: {
        data: responseData,
        ledger: {
          costThisCall: session.costPerCall,
          totalSpent: session.spentSoFar,
          remainingBudget: session.sessionCap - session.spentSoFar,
          sessionStatus: session.status,
          network: session.network,
          stablecoin: session.stablecoin,
        },
      },
      executedBy: "botspeak",
    };
  } catch (err: any) {
    return {
      taskId: task.id,
      status: "error",
      result: `BotSpeak gateway error: ${err.message}`,
      executedBy: "botspeak",
    };
  }
}

// ─────────────────────────────────────────────
// Skill: Get session status / ledger state
// ─────────────────────────────────────────────
export async function skillBotSpeakSessionStatus(task: AgentTask): Promise<AgentResult> {
  const { sessionId } = task.payload as { sessionId: string };
  const session = SESSION_STORE.get(sessionId);

  if (!session) {
    return {
      taskId: task.id,
      status: "error",
      result: `Session ${sessionId} not found`,
      executedBy: "botspeak",
    };
  }

  return {
    taskId: task.id,
    status: "success",
    result: {
      sessionId: session.sessionId,
      targetUrl: session.targetUrl,
      network: session.network,
      stablecoin: session.stablecoin,
      costPerCall: session.costPerCall,
      sessionCap: session.sessionCap,
      spentSoFar: session.spentSoFar,
      remainingBudget: session.sessionCap - session.spentSoFar,
      utilizationPct: ((session.spentSoFar / session.sessionCap) * 100).toFixed(2) + "%",
      status: session.status,
      expiresAt: new Date(session.expiresAt).toISOString(),
      takRateRevenue: (session.spentSoFar * 0.005).toFixed(6), // 0.50% BotSpeak take-rate
    },
    executedBy: "botspeak",
  };
}

// ─────────────────────────────────────────────
// Skill: List all active sessions (swarm-wide)
// ─────────────────────────────────────────────
export async function skillBotSpeakListSessions(task: AgentTask): Promise<AgentResult> {
  const sessions = Array.from(SESSION_STORE.values()).map((s) => ({
    sessionId: s.sessionId,
    targetUrl: s.targetUrl,
    network: s.network,
    spentSoFar: s.spentSoFar,
    sessionCap: s.sessionCap,
    status: s.status,
    expiresAt: new Date(s.expiresAt).toISOString(),
  }));

  return {
    taskId: task.id,
    status: "success",
    result: { count: sessions.length, sessions },
    executedBy: "botspeak",
  };
}
