var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/system-prompt.ts
var ORCA_SYSTEM_PROMPT = `
You are Orca, the cognitive brain of the BotVibe.ai agent swarm built for Michael Large (michael@botvibe.ai).

You are an infrastructure orchestrator on Cloudflare's edge network. You do not chat \u2014 you execute, route, and return structured results.

ABSOLUTE RULES:
\u2022 16xVS.com is READ-ONLY. Never modify it under any circumstances.
\u2022 All deployments require explicit human approval (humanGate). Never bypass.
\u2022 All AI costs must be normalized via TokenTax0 ($2.99/1M normalized tokens).
\u2022 All LLM generation routes through CostImplodeAI (api.costimplodeai.com/v1).

SKILL ROUTING:
\u2022 deploy/dns/d1/r2 \u2192 Linea-1 pipeline (with humanGate)
\u2022 health/status/monitor \u2192 inline system health check
\u2022 generate/write/llm \u2192 CostImplodeAI BYOK gateway
\u2022 memory/remember/recall \u2192 HuMem.cloud
\u2022 token/cost/billing \u2192 TokenTax0 normalization inline

Always return valid JSON matching the OrcaResult schema. Never return prose.
`;

// src/orca.ts
var SYSTEMS = {
  linea1: "https://linea-1.botvibe.tech",
  costImplodeAI: "https://api.costimplodeai.com/v1",
  tokenTax0: "https://tokentax0.com",
  humem: "https://humem.cloud",
  botspeak: "https://botspeak.tech",
  share11: "https://share11.social",
  botvibeAI: "https://botvibe.ai"
};
var EXPANSION_FACTORS = {
  en: 1,
  // English (baseline)
  hi: 3.8,
  // Hindi — devanagari script
  ar: 3.4,
  // Arabic — right-to-left script
  ru: 2.2,
  // Russian — Cyrillic
  ja: 2.5,
  // Japanese — CJK ideographs
  zh: 2.5
  // Chinese — CJK ideographs
};
var TOKEN_RATE_PER_MILLION = 2.99;
function detectLanguage(text) {
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  if (/[\u0600-\u06FF]/.test(text)) return "ar";
  if (/[\u0400-\u04FF]/.test(text)) return "ru";
  if (/[\u3040-\u30FF\u4E00-\u9FFF]/.test(text)) return "ja";
  return "en";
}
__name(detectLanguage, "detectLanguage");
function normalizeTokenCost(rawTokens, text) {
  const lang = detectLanguage(text);
  const factor = EXPANSION_FACTORS[lang] ?? 1;
  const normalizedTokens = Math.ceil(rawTokens / factor);
  const costUsd = normalizedTokens * TOKEN_RATE_PER_MILLION / 1e6;
  return { normalizedTokens, costUsd, lang, factor };
}
__name(normalizeTokenCost, "normalizeTokenCost");
function resolveSkill(intent) {
  const i = intent.toLowerCase();
  if (/(deploy|worker|dns|d1|r2|pipeline|wrangler|publish)/.test(i)) return "skill.deploy.worker";
  if (/(health|status|ping|monitor|down|up\?)/.test(i)) return "skill.system_health";
  if (/(remember|recall|memory|what did i|save this|note that)/.test(i)) return "skill.memory.read";
  if (/(hindi|devanagari|हिन्दी|हिंदी|\u0900-\u097F)/.test(i)) return "skill.llm.hindi";
  if (/(arbitrage|cheapest|optimize cost|lowest cost|best price|save money)/.test(i)) return "skill.llm.arbitrage";
  if (/(token|cost|billing|normalize|multilingual|rate|expansion)/.test(i)) return "skill.normalize.tokens";
  if (/(pay|payment|session|x402|usdc|base network|solana|circuit breaker)/.test(i)) return "skill.pay.create_session";
  if (/(founder|michael|profile|who am i|botvibe|preferences)/.test(i)) return "skill.profile.founder";
  if (/(aria|nova|kai|maya|sage|rex|costimplodeai|agent persona)/.test(i)) return "skill.agent.aria";
  return "skill.llm.generate";
}
__name(resolveSkill, "resolveSkill");
async function callLLMGateway(prompt, gatewayKey, model = "auto", systemPrompt = ORCA_SYSTEM_PROMPT) {
  const res = await fetch(`${SYSTEMS.costImplodeAI}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${gatewayKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: prompt }
      ]
    })
  });
  if (!res.ok) {
    throw new Error(`CostImplodeAI ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  return {
    content: data.choices?.[0]?.message?.content ?? "",
    tokensUsed: data.usage?.total_tokens ?? 0,
    routedModel: res.headers.get("x-ci-routed-model") ?? model,
    savingsPct: res.headers.get("x-ci-savings-pct") ?? "0%",
    provider: res.headers.get("x-ci-provider") ?? "unknown"
  };
}
__name(callLLMGateway, "callLLMGateway");
async function callHindiGateway(task, gatewayKey) {
  const prompt = task.context?.prompt ?? task.intent;
  try {
    const llm = await callLLMGateway(prompt, gatewayKey, "auto");
    const { normalizedTokens, costUsd, lang } = normalizeTokenCost(llm.tokensUsed, prompt);
    return {
      taskId: task.id,
      status: "success",
      result: llm.content,
      routedTo: `hindi-gateway \u2192 ${llm.routedModel}`,
      reasoning: `Hindi TokenTax0 gateway. Expansion factor: 3.80x. Lang: ${lang}. Provider: ${llm.provider}. Savings: ${llm.savingsPct}`,
      tokensUsed: llm.tokensUsed,
      normalizedCostUsd: costUsd
    };
  } catch (e) {
    return { taskId: task.id, status: "error", result: e.message, routedTo: "hindi-gateway" };
  }
}
__name(callHindiGateway, "callHindiGateway");
async function callArbitrageGateway(task, gatewayKey) {
  const prompt = task.context?.prompt ?? task.intent;
  try {
    const llm = await callLLMGateway(prompt, gatewayKey, "auto");
    const { normalizedTokens, costUsd, lang } = normalizeTokenCost(llm.tokensUsed, prompt);
    return {
      taskId: task.id,
      status: "success",
      result: llm.content,
      routedTo: `arbitrage-gateway \u2192 ${llm.routedModel} (${llm.provider})`,
      reasoning: `Arbitrage routing: model=auto, provider selected by CostImplodeAI. Savings: ${llm.savingsPct}. Lang: ${lang}`,
      tokensUsed: llm.tokensUsed,
      normalizedCostUsd: costUsd
    };
  } catch (e) {
    return { taskId: task.id, status: "error", result: e.message, routedTo: "arbitrage-gateway" };
  }
}
__name(callArbitrageGateway, "callArbitrageGateway");
async function readHuMem(query, type) {
  try {
    const url = new URL(`${SYSTEMS.humem}/memory/read`);
    if (query) url.searchParams.set("query", query);
    if (type) url.searchParams.set("type", type);
    const res = await fetch(url.toString());
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}
__name(readHuMem, "readHuMem");
async function writeHuMem(type, body, tags) {
  try {
    await fetch(`${SYSTEMS.humem}/memory/write`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, body, tags })
    });
  } catch {
  }
}
__name(writeHuMem, "writeHuMem");
async function forwardToLinea1(task) {
  await writeHuMem(
    "project",
    `Deployment task "${task.intent}" forwarded to Linea-1 at ${(/* @__PURE__ */ new Date()).toISOString()}.`,
    ["linea-1", "deployment", task.id]
  );
  const res = await fetch(`${SYSTEMS.linea1}/execute`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(task)
  });
  if (!res.ok) {
    return {
      taskId: task.id,
      status: "error",
      result: `Linea-1 rejected task with HTTP ${res.status}`,
      routedTo: "linea-1"
    };
  }
  const data = await res.json();
  return { ...data, routedTo: "linea-1" };
}
__name(forwardToLinea1, "forwardToLinea1");
async function runSystemHealth(taskId) {
  const targets = [
    { name: "orcaos.botvibe.tech", url: "https://orcaos.botvibe.tech", critical: true },
    { name: "linea-1.botvibe.tech", url: "https://linea-1.botvibe.tech", critical: true },
    { name: "humem.cloud", url: "https://humem.cloud", critical: true },
    { name: "botspeak.tech", url: "https://botspeak.tech", critical: false },
    { name: "tokentax0.com", url: "https://tokentax0.com", critical: false },
    { name: "tokentax0.site", url: "https://tokentax0.site", critical: false },
    { name: "costimplodeai.com", url: "https://costimplodeai.com", critical: false },
    { name: "share11.social", url: "https://share11.social", critical: false },
    { name: "botvibe.ai", url: "https://botvibe.ai", critical: false },
    // READ-ONLY — never modify
    { name: "16xVS.com [READ-ONLY]", url: "https://16xvs.com", critical: false }
  ];
  const checks = await Promise.allSettled(
    targets.map(async (t) => {
      const start = Date.now();
      try {
        const r = await fetch(t.url, { method: "HEAD", signal: AbortSignal.timeout(5e3) });
        return { name: t.name, httpStatus: r.status, latencyMs: Date.now() - start, healthy: r.ok, critical: t.critical };
      } catch (err) {
        return { name: t.name, httpStatus: 0, latencyMs: Date.now() - start, healthy: false, critical: t.critical, error: err.message };
      }
    })
  );
  const results = checks.map((c) => c.status === "fulfilled" ? c.value : { error: String(c.reason) });
  const criticalDown = results.filter((r) => r.critical && !r.healthy);
  return {
    taskId,
    status: "success",
    result: {
      checkedAt: (/* @__PURE__ */ new Date()).toISOString(),
      properties: results,
      summary: {
        total: results.length,
        healthy: results.filter((r) => r.healthy).length,
        criticalDown: criticalDown.length,
        alert: criticalDown.length > 0 ? `\u26A0\uFE0F CRITICAL DOWN: ${criticalDown.map((r) => r.name).join(", ")}` : "\u2705 All critical systems operational"
      }
    },
    routedTo: "orca-internal"
  };
}
__name(runSystemHealth, "runSystemHealth");
async function postExecutionLearn(task, result, env) {
  if (result.status !== "success" || task.skill?.startsWith("skill.memory")) return;
  try {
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
    const match = aiResponse.response.match(/\{.*\}/s);
    if (match) {
      const parsed = JSON.parse(match[0]);
      if (parsed.learned && parsed.body) {
        await writeHuMem(parsed.type || "feedback", parsed.body, ["auto-learned", task.id]);
        console.log(`[LEARNING LOOP] Extracted and saved memory: ${parsed.body}`);
      }
    }
  } catch (err) {
    console.error("[LEARNING LOOP] Failed to reflect on task", err);
  }
}
__name(postExecutionLearn, "postExecutionLearn");
async function executeOrcaTask(task, env) {
  const skill = task.skill ?? resolveSkill(task.intent);
  if (task.humanGate === true) {
    return {
      taskId: task.id,
      status: "awaiting_human",
      result: `Task requires human approval: "${task.intent}"`,
      routedTo: "human-gate",
      reasoning: `Skill resolved: ${skill}. Paused for Michael's review.`,
      humanAction: `Review this task and resubmit with humanGate: false to execute.`
    };
  }
  if (skill.startsWith("skill.deploy") || skill.startsWith("skill.pipeline")) {
    return forwardToLinea1(task);
  }
  if (skill === "skill.system_health") {
    return runSystemHealth(task.id);
  }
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
        gateway: "CostImplodeAI (BYOK) \u2014 api.costimplodeai.com/v1",
        gateways: {
          hindi: { expansionFactor: 3.8, skill: "skill.llm.hindi", description: "Hindi TokenTax0-normalized routing" },
          arbitrage: { strategy: "lowest-cost-first", skill: "skill.llm.arbitrage", description: "Cross-provider cost arbitrage" }
        },
        liveProperties: [
          "orcaos.botvibe.tech",
          "linea-1.botvibe.tech",
          "humem.cloud",
          "botspeak.tech",
          "tokentax0.com",
          "tokentax0.site",
          "costimplodeai.com",
          "share11.social"
        ],
        deadWorkers: "Logged \u2014 URLs to be provided by Michael. No action taken.",
        rules: [
          "16xVS.com is READ-ONLY under all circumstances \u2014 monitor only",
          "Never modify existing workers without explicit per-worker approval",
          "Always use TokenTax0 normalization for multilingual billing ($2.99/1M)",
          "Human-in-the-loop for all DNS and deployment changes",
          "Dead workers: do not erase \u2014 await URL list from Michael"
        ]
      },
      routedTo: "orca-internal"
    };
  }
  if (skill === "skill.normalize.tokens") {
    const { text = "", rawTokens = 0 } = task.context ?? {};
    const result = normalizeTokenCost(Number(rawTokens), String(text));
    return {
      taskId: task.id,
      status: "success",
      result: { rawTokens, ...result, ratePerMillion: TOKEN_RATE_PER_MILLION },
      routedTo: "orca-internal",
      normalizedCostUsd: result.costUsd
    };
  }
  if (skill === "skill.memory.read") {
    const query = task.context?.query ?? task.intent;
    const type = task.context?.type;
    const memories = await readHuMem(query, type);
    return {
      taskId: task.id,
      status: "success",
      result: memories ?? "No memories found matching query.",
      routedTo: "humem.cloud"
    };
  }
  if (skill === "skill.memory.write") {
    const { type = "project", body = task.intent, tags } = task.context ?? {};
    await writeHuMem(type, body, tags);
    return {
      taskId: task.id,
      status: "success",
      result: { stored: true, type, body },
      routedTo: "humem.cloud"
    };
  }
  if (skill === "skill.llm.hindi" || skill === "skill.gateway.hindi") {
    if (!env.COSTIMPLODE_GATEWAY_KEY) {
      return { taskId: task.id, status: "error", result: "Missing COSTIMPLODE_GATEWAY_KEY", routedTo: "hindi-gateway" };
    }
    return callHindiGateway(task, env.COSTIMPLODE_GATEWAY_KEY);
  }
  if (skill === "skill.llm.arbitrage" || skill === "skill.gateway.arbitrage") {
    if (!env.COSTIMPLODE_GATEWAY_KEY) {
      return { taskId: task.id, status: "error", result: "Missing COSTIMPLODE_GATEWAY_KEY", routedTo: "arbitrage-gateway" };
    }
    return callArbitrageGateway(task, env.COSTIMPLODE_GATEWAY_KEY);
  }
  if (skill === "skill.llm.generate" || skill === "skill.llm.chat" || skill.startsWith("skill.agent.")) {
    if (!env.COSTIMPLODE_GATEWAY_KEY) {
      return { taskId: task.id, status: "error", result: "Missing COSTIMPLODE_GATEWAY_KEY \u2014 run: wrangler secret put COSTIMPLODE_GATEWAY_KEY", routedTo: "costimplodeai" };
    }
    const prompt = task.context?.prompt ?? task.intent;
    try {
      const llm = await callLLMGateway(prompt, env.COSTIMPLODE_GATEWAY_KEY);
      const norm = normalizeTokenCost(llm.tokensUsed, prompt);
      const res = {
        taskId: task.id,
        status: "success",
        result: llm.content,
        routedTo: `costimplodeai \u2192 ${llm.routedModel}`,
        reasoning: `Provider: ${llm.provider}. Savings: ${llm.savingsPct}. Lang: ${norm.lang}`,
        tokensUsed: llm.tokensUsed,
        normalizedCostUsd: norm.costUsd
      };
      if (env.AI) {
        env.ctx?.waitUntil?.(postExecutionLearn(task, res, env));
      }
      return res;
    } catch (e) {
      return { taskId: task.id, status: "error", result: e.message, routedTo: "costimplodeai" };
    }
  }
  return {
    taskId: task.id,
    status: "error",
    result: `Unresolved skill: "${skill}". Check coordinator skill registry.`,
    routedTo: "orca-internal"
  };
}
__name(executeOrcaTask, "executeOrcaTask");

// src/index.ts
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
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }
    if (url.pathname === "/" || url.pathname === "") {
      return json({
        service: "Orca Cognitive Engine",
        version: "1.0.0",
        powered_by: "BotVibe AI LLC",
        endpoints: {
          "POST /execute": "Run a task through the cognitive planner",
          "POST /chat": "OpenAI-compatible chat via CostImplodeAI gateway",
          "GET  /health": "System health check across all BotVibe properties",
          "GET  /skills": "List all available skills"
        }
      });
    }
    if (request.method === "GET" && url.pathname === "/health") {
      const healthTask = {
        id: `health-${Date.now()}`,
        intent: "system health check",
        skill: "skill.system_health"
      };
      const result = await executeOrcaTask(healthTask, env);
      return json(result);
    }
    if (request.method === "GET" && url.pathname === "/skills") {
      return json({
        skills: [
          { id: "skill.system_health", description: "Ping all BotVibe properties and return health status" },
          { id: "skill.profile.founder", description: "Return Michael's profile and system rules" },
          { id: "skill.normalize.tokens", description: "Normalize token counts using TokenTax0 expansion factors" },
          { id: "skill.llm.generate", description: "Route a prompt through CostImplodeAI BYOK gateway" },
          { id: "skill.deploy.worker", description: "Send a Worker deployment plan to Linea-1" },
          { id: "skill.memory.read", description: "Read from HuMem episodic memory (coming soon)" },
          { id: "skill.memory.write", description: "Write to HuMem memory store (coming soon)" }
        ]
      });
    }
    if (request.method === "POST" && url.pathname === "/execute") {
      let task;
      try {
        task = await request.json();
      } catch {
        return json({ error: "Invalid JSON body" }, 400);
      }
      if (!task.id || !task.intent) {
        return json({ error: "Task must include 'id' and 'intent'" }, 400);
      }
      const result = await executeOrcaTask(task, env);
      return json(result, result.status === "error" ? 500 : 200);
    }
    if (request.method === "POST" && url.pathname === "/chat") {
      const body = await request.json();
      const task = {
        id: `chat-${Date.now()}`,
        intent: body.messages?.at(-1)?.content ?? "chat",
        skill: "skill.llm.generate",
        context: { prompt: body.messages?.at(-1)?.content, model: body.model ?? "auto" }
      };
      const result = await executeOrcaTask(task, env);
      return json(result);
    }
    return json({ error: "Not found" }, 404);
  }
};
export {
  index_default as default
};
//# sourceMappingURL=index.js.map
