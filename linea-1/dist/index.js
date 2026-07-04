var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/index.ts
var BLOCKED_DOMAINS = ["16xvs.com", "16xVS.com"];
function isDomainBlocked(name) {
  return BLOCKED_DOMAINS.some((d) => name.toLowerCase().includes(d.toLowerCase()));
}
__name(isDomainBlocked, "isDomainBlocked");
async function cfApi(env, path, method = "GET", body) {
  const res = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${env.CF_SCOPED_TOKEN}`,
      "Content-Type": "application/json"
    },
    body: body ? JSON.stringify(body) : void 0
  });
  const data = await res.json();
  if (!data.success) throw new Error(JSON.stringify(data.errors));
  return data.result;
}
__name(cfApi, "cfApi");
async function deployWorker(task, env) {
  const { workerName, scriptContent, compatibilityDate = "2024-01-01" } = task.payload;
  if (!workerName || !scriptContent) {
    return { taskId: task.id, status: "error", result: "Missing workerName or scriptContent", skill: task.skill };
  }
  if (isDomainBlocked(workerName)) {
    return { taskId: task.id, status: "blocked", result: `BLOCKED: ${workerName} is a protected resource`, skill: task.skill };
  }
  const form = new FormData();
  form.append("metadata", JSON.stringify({ main_module: "worker.js", compatibility_date: compatibilityDate }));
  form.append("worker.js", new Blob([scriptContent], { type: "application/javascript+module" }), "worker.js");
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/workers/scripts/${workerName}`,
    {
      method: "PUT",
      headers: { Authorization: `Bearer ${env.CF_SCOPED_TOKEN}` },
      body: form
    }
  );
  if (!res.ok) {
    const err = await res.text();
    return { taskId: task.id, status: "error", result: `CF API error: ${err}`, skill: task.skill };
  }
  return { taskId: task.id, status: "success", result: { workerName, deployed: true }, skill: task.skill };
}
__name(deployWorker, "deployWorker");
async function manageDns(task, env) {
  const { zoneId, type, name, content, ttl = 1, proxied = true } = task.payload;
  if (!zoneId || !type || !name || !content) {
    return { taskId: task.id, status: "error", result: "Missing required DNS fields: zoneId, type, name, content", skill: task.skill };
  }
  if (isDomainBlocked(name)) {
    return { taskId: task.id, status: "blocked", result: `BLOCKED: Cannot modify DNS for protected domain ${name}`, skill: task.skill };
  }
  try {
    const result = await cfApi(env, `/zones/${zoneId}/dns_records`, "POST", { type, name, content, ttl, proxied });
    return { taskId: task.id, status: "success", result, skill: task.skill };
  } catch (e) {
    return { taskId: task.id, status: "error", result: e.message, skill: task.skill };
  }
}
__name(manageDns, "manageDns");
async function createD1(task, env) {
  const { name } = task.payload;
  if (!name) return { taskId: task.id, status: "error", result: "Missing database name", skill: task.skill };
  try {
    const result = await cfApi(env, `/accounts/${env.CF_ACCOUNT_ID}/d1/database`, "POST", { name });
    return { taskId: task.id, status: "success", result, skill: task.skill };
  } catch (e) {
    return { taskId: task.id, status: "error", result: e.message, skill: task.skill };
  }
}
__name(createD1, "createD1");
async function executeDeployTask(task, env) {
  switch (task.skill) {
    case "skill.deploy.worker":
      return deployWorker(task, env);
    case "skill.deploy.dns":
      return manageDns(task, env);
    case "skill.deploy.d1":
      return createD1(task, env);
    default:
      return { taskId: task.id, status: "error", result: `Unknown skill: ${task.skill}`, skill: task.skill };
  }
}
__name(executeDeployTask, "executeDeployTask");
var corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};
function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders }
  });
}
__name(json, "json");
var index_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
    if (url.pathname === "/" || url.pathname === "") {
      return json({
        service: "Linea-1 Assembly Pipeline",
        version: "1.0.0",
        powered_by: "BotVibe AI LLC",
        endpoints: {
          "POST /execute": "Execute a deployment task from Orca",
          "GET  /health": "Worker health check"
        },
        safety: "16xVS.com is a permanently blocked resource"
      });
    }
    if (request.method === "GET" && url.pathname === "/health") {
      return json({ status: "online", service: "linea-1", ts: Date.now() });
    }
    if (request.method === "POST" && url.pathname === "/execute") {
      let task;
      try {
        task = await request.json();
      } catch {
        return json({ error: "Invalid JSON" }, 400);
      }
      if (!task.id || !task.skill) {
        return json({ error: "Task requires 'id' and 'skill'" }, 400);
      }
      if (task.humanGate !== false && (task.skill.includes("deploy") || task.skill.includes("dns"))) {
        return json({
          taskId: task.id,
          status: "blocked",
          result: "Deployment tasks require explicit human approval. Set humanGate: false to confirm.",
          skill: task.skill
        }, 403);
      }
      const result = await executeDeployTask(task, env);
      return json(result, result.status === "error" ? 500 : 200);
    }
    return json({ error: "Not found" }, 404);
  }
};
export {
  index_default as default
};
//# sourceMappingURL=index.js.map
