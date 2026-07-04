/**
 * Orca Worker Entry Point
 * Deployed to: orca-cognitive-engine.michael-38d.workers.dev
 * Custom domain: orcaos.botvibe.tech
 */

import { executeOrcaTask, OrcaTask, Env } from "./orca";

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

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    // ── GET / — identity
    if (url.pathname === "/" || url.pathname === "") {
      return json({
        service: "Orca Cognitive Engine",
        version: "1.0.0",
        powered_by: "BotVibe AI LLC",
        endpoints: {
          "POST /execute": "Run a task through the cognitive planner",
          "POST /chat":    "OpenAI-compatible chat via CostImplodeAI gateway",
          "GET  /health":  "System health check across all BotVibe properties",
          "GET  /skills":  "List all available skills",
        },
      });
    }

    // ── GET /health — system-wide ping
    if (request.method === "GET" && url.pathname === "/health") {
      const healthTask: OrcaTask = {
        id: `health-${Date.now()}`,
        intent: "system health check",
        skill: "skill.system_health",
      };
      const result = await executeOrcaTask(healthTask, env);
      return json(result);
    }

    // ── GET /skills — skill directory
    if (request.method === "GET" && url.pathname === "/skills") {
      return json({
        skills: [
          { id: "skill.system_health",    description: "Ping all BotVibe properties and return health status" },
          { id: "skill.profile.founder",  description: "Return Michael's profile and system rules" },
          { id: "skill.normalize.tokens", description: "Normalize token counts using TokenTax0 expansion factors" },
          { id: "skill.llm.generate",     description: "Route a prompt through CostImplodeAI BYOK gateway" },
          { id: "skill.deploy.worker",    description: "Send a Worker deployment plan to Linea-1" },
          { id: "skill.memory.read",      description: "Read from HuMem episodic memory (coming soon)" },
          { id: "skill.memory.write",     description: "Write to HuMem memory store (coming soon)" },
        ],
      });
    }

    // ── POST /execute — primary task execution endpoint
    if (request.method === "POST" && url.pathname === "/execute") {
      let task: OrcaTask;
      try {
        task = await request.json() as OrcaTask;
      } catch {
        return json({ error: "Invalid JSON body" }, 400);
      }
      if (!task.id || !task.intent) {
        return json({ error: "Task must include 'id' and 'intent'" }, 400);
      }
      const result = await executeOrcaTask(task, env);
      return json(result, result.status === "error" ? 500 : 200);
    }

    // ── POST /chat — OpenAI-compatible chat endpoint passthrough
    if (request.method === "POST" && url.pathname === "/chat") {
      const body: any = await request.json();
      const task: OrcaTask = {
        id: `chat-${Date.now()}`,
        intent: body.messages?.at(-1)?.content ?? "chat",
        skill: "skill.llm.generate",
        context: { prompt: body.messages?.at(-1)?.content, model: body.model ?? "auto" },
      };
      const result = await executeOrcaTask(task, env);
      return json(result);
    }

    return json({ error: "Not found" }, 404);
  },
};
