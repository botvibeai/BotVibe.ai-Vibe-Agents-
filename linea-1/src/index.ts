/**
 * Linea-1 Assembly Pipeline
 * Deployed to: linea-orca-api-staging.michael-38d.workers.dev
 * Custom domain: linea-1.botvibe.tech
 *
 * Receives deployment tasks from Orca and executes them via Cloudflare API.
 * Acts as the "hands" of the swarm — Orca thinks, Linea-1 acts.
 *
 * Capabilities:
 *   - Deploy/update Cloudflare Workers
 *   - Manage DNS records
 *   - Create/manage D1 databases
 *   - Create/manage R2 buckets
 *   - Report execution results back to Orca
 *
 * Safety rules hardcoded here:
 *   - 16xVS.com domain is blocked at all levels
 *   - All destructive ops require humanGate === false explicitly set
 */

export interface Env {
  CF_ACCOUNT_ID: string;
  CF_SCOPED_TOKEN: string;
}

export interface DeployTask {
  id: string;
  intent?: string;
  skill: string;
  payload: Record<string, unknown>;
  requestedBy?: string;
  humanGate?: boolean;
}

export interface DeployResult {
  taskId: string;
  status: "success" | "error" | "blocked";
  result: unknown;
  skill: string;
}

// ─────────────────────────────────────────────
// SAFETY: Blocked domains / resources
// These cannot be modified under ANY conditions
// ─────────────────────────────────────────────
const BLOCKED_DOMAINS = ["16xvs.com", "16xVS.com"];

function isDomainBlocked(name: string): boolean {
  return BLOCKED_DOMAINS.some((d) => name.toLowerCase().includes(d.toLowerCase()));
}

// ─────────────────────────────────────────────
// Cloudflare API helper
// ─────────────────────────────────────────────
async function cfApi(env: Env, path: string, method = "GET", body?: unknown) {
  const res = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${env.CF_SCOPED_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data: any = await res.json();
  if (!data.success) throw new Error(JSON.stringify(data.errors));
  return data.result;
}

// ─────────────────────────────────────────────
// Skill: Deploy a Worker script
// ─────────────────────────────────────────────
async function deployWorker(task: DeployTask, env: Env): Promise<DeployResult> {
  const { workerName, scriptContent, compatibilityDate = "2024-01-01" } = task.payload as any;

  if (!workerName || !scriptContent) {
    return { taskId: task.id, status: "error", result: "Missing workerName or scriptContent", skill: task.skill };
  }
  if (isDomainBlocked(workerName)) {
    return { taskId: task.id, status: "blocked", result: `BLOCKED: ${workerName} is a protected resource`, skill: task.skill };
  }

  const form = new FormData();
  form.append("metadata", JSON.stringify({ main_module: "worker.js", compatibility_date: compatibilityDate }));
  form.append("worker.js", new Blob([scriptContent as string], { type: "application/javascript+module" }), "worker.js");

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/workers/scripts/${workerName}`,
    {
      method: "PUT",
      headers: { Authorization: `Bearer ${env.CF_SCOPED_TOKEN}` },
      body: form,
    }
  );

  if (!res.ok) {
    const err = await res.text();
    return { taskId: task.id, status: "error", result: `CF API error: ${err}`, skill: task.skill };
  }

  return { taskId: task.id, status: "success", result: { workerName, deployed: true }, skill: task.skill };
}

// ─────────────────────────────────────────────
// Skill: Create or update a DNS record
// ─────────────────────────────────────────────
async function manageDns(task: DeployTask, env: Env): Promise<DeployResult> {
  const { zoneId, type, name, content, ttl = 1, proxied = true } = task.payload as any;

  if (!zoneId || !type || !name || !content) {
    return { taskId: task.id, status: "error", result: "Missing required DNS fields: zoneId, type, name, content", skill: task.skill };
  }
  if (isDomainBlocked(name)) {
    return { taskId: task.id, status: "blocked", result: `BLOCKED: Cannot modify DNS for protected domain ${name}`, skill: task.skill };
  }

  try {
    const result = await cfApi(env, `/zones/${zoneId}/dns_records`, "POST", { type, name, content, ttl, proxied });
    return { taskId: task.id, status: "success", result, skill: task.skill };
  } catch (e: any) {
    return { taskId: task.id, status: "error", result: e.message, skill: task.skill };
  }
}

// ─────────────────────────────────────────────
// Skill: Create a D1 database
// ─────────────────────────────────────────────
async function createD1(task: DeployTask, env: Env): Promise<DeployResult> {
  const { name } = task.payload as any;
  if (!name) return { taskId: task.id, status: "error", result: "Missing database name", skill: task.skill };

  try {
    const result = await cfApi(env, `/accounts/${env.CF_ACCOUNT_ID}/d1/database`, "POST", { name });
    return { taskId: task.id, status: "success", result, skill: task.skill };
  } catch (e: any) {
    return { taskId: task.id, status: "error", result: e.message, skill: task.skill };
  }
}

// ─────────────────────────────────────────────
// Skill router
// ─────────────────────────────────────────────
async function executeDeployTask(task: DeployTask, env: Env): Promise<DeployResult> {
  switch (task.skill) {
    case "skill.deploy.worker":   return deployWorker(task, env);
    case "skill.deploy.dns":      return manageDns(task, env);
    case "skill.deploy.d1":       return createD1(task, env);
    default:
      return { taskId: task.id, status: "error", result: `Unknown skill: ${task.skill}`, skill: task.skill };
  }
}

// ─────────────────────────────────────────────
// HTTP Handler
// ─────────────────────────────────────────────
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

    // ── GET / — identity
    if (url.pathname === "/" || url.pathname === "") {
      return json({
        service: "Linea-1 Assembly Pipeline",
        version: "1.0.0",
        powered_by: "BotVibe AI LLC",
        endpoints: {
          "POST /execute": "Execute a deployment task from Orca",
          "GET  /health":  "Worker health check",
        },
        safety: "16xVS.com is a permanently blocked resource",
      });
    }

    // ── GET /health
    if (request.method === "GET" && url.pathname === "/health") {
      return json({ status: "online", service: "linea-1", ts: Date.now() });
    }

    // ── POST /execute — receive task from Orca
    if (request.method === "POST" && url.pathname === "/execute") {
      let task: DeployTask;
      try {
        task = await request.json() as DeployTask;
      } catch {
        return json({ error: "Invalid JSON" }, 400);
      }
      if (!task.id || !task.skill) {
        return json({ error: "Task requires 'id' and 'skill'" }, 400);
      }

      // Safety gate: require explicit humanGate bypass for destructive ops
      if (task.humanGate !== false && (task.skill.includes("deploy") || task.skill.includes("dns"))) {
        return json({
          taskId: task.id,
          status: "blocked",
          result: "Deployment tasks require explicit human approval. Set humanGate: false to confirm.",
          skill: task.skill,
        }, 403);
      }

      const result = await executeDeployTask(task, env);
      return json(result, result.status === "error" ? 500 : 200);
    }

    return json({ error: "Not found" }, 404);
  },
};
