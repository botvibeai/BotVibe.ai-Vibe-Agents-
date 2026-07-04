import { DurableObject } from "cloudflare:workers";
import { routeTask, AgentTask, AgentResult } from "./coordinator";
import { SKILL_HANDLERS } from "./skills";

// ─────────────────────────────────────────────
// Environment Bindings
// ─────────────────────────────────────────────
interface Env {
  PERSISTENT_STATE_STORE: DurableObjectNamespace;
  CF_ACCOUNT_ID?: string;
  CF_SCOPED_TOKEN?: string;
}

// ─────────────────────────────────────────────
// BootAgentDurableObject
// Zero-trust bootstrap: ingests global key briefly,
// generates scoped tokens, wipes itself clean.
// ─────────────────────────────────────────────
export class BootAgentDurableObject extends DurableObject {
  private tempAdminCredentialKey: string | null = null;

  constructor(state: DurableObjectState, env: Env) {
    super(state, env);
  }

  async runSecureBootstrap(accountId: string, rawGlobalKey: string, adminEmail: string): Promise<boolean> {
    this.tempAdminCredentialKey = rawGlobalKey;
    try {
      const ok = await this.generateScopedTokens(accountId, adminEmail);
      if (ok) await this.purgeAdministrativeCredentials();
      return ok;
    } catch (e) {
      await this.purgeAdministrativeCredentials();
      throw new Error(`Bootstrap failed. Credentials purged: ${e}`);
    }
  }

  private async generateScopedTokens(accountId: string, adminEmail: string): Promise<boolean> {
    if (!this.tempAdminCredentialKey) throw new Error("No credentials in memory.");

    const groupsRes = await fetch("https://api.cloudflare.com/client/v4/user/tokens/permission_groups", {
      headers: {
        "X-Auth-Email": adminEmail,
        "X-Auth-Key": this.tempAdminCredentialKey,
        "Content-Type": "application/json",
      },
    });
    if (!groupsRes.ok) return false;
    const groups: any = await groupsRes.json();

    const requiredPerms = ["Workers Scripts Write", "D1 Write", "R2 Write", "DNS Write", "Zone Write"];
    const matched = groups.result.filter((g: any) => requiredPerms.includes(g.name));

    const tokenRes = await fetch("https://api.cloudflare.com/client/v4/user/tokens", {
      method: "POST",
      headers: {
        "X-Auth-Email": adminEmail,
        "X-Auth-Key": this.tempAdminCredentialKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: `BotVibe-Scoped-${Date.now()}`,
        policies: [{
          effect: "allow",
          resources: { [`com.cloudflare.api.account.${accountId}`]: "*" },
          permission_groups: matched.map((g: any) => ({ id: g.id })),
        }],
      }),
    });

    if (!tokenRes.ok) return false;
    const token: any = await tokenRes.json();
    await this.ctx.storage.put("scoped_api_token", token.result.value);
    await this.ctx.storage.put("active_account_id", accountId);
    return true;
  }

  private async purgeAdministrativeCredentials(): Promise<void> {
    this.tempAdminCredentialKey = null;
    await this.ctx.storage.delete("temp_bootstrap_key");
  }

  // ─── Agent Task Execution RPC ───
  async executeTask(task: AgentTask): Promise<AgentResult> {
    // Try local skill handlers first (edge-native, no network hop)
    const localHandler = SKILL_HANDLERS[task.skill];
    if (localHandler) {
      return localHandler(task);
    }
    // Fall back to coordinator routing (Orca or Linea-1)
    return routeTask(task);
  }
}

// ─────────────────────────────────────────────
// Main Fetch Handler — HTTP gateway for the swarm
// ─────────────────────────────────────────────
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // CORS headers for all responses
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    // ── POST /bootstrap ── Zero-trust initialization
    if (request.method === "POST" && url.pathname === "/bootstrap") {
      const { accountId, rawGlobalKey, adminEmail } = await request.json() as any;
      const id = env.PERSISTENT_STATE_STORE.idFromName("boot-agent");
      const obj = env.PERSISTENT_STATE_STORE.get(id) as unknown as BootAgentDurableObject;
      const success = await obj.runSecureBootstrap(accountId, rawGlobalKey, adminEmail);
      return new Response(
        JSON.stringify({ ok: success, message: success ? "Bootstrap complete. Global key purged." : "Bootstrap failed." }),
        { status: success ? 200 : 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // ── POST /task ── Execute an agent skill task
    if (request.method === "POST" && url.pathname === "/task") {
      const task = await request.json() as AgentTask;
      if (!task.id || !task.skill) {
        return new Response(JSON.stringify({ error: "Invalid task: missing id or skill" }), {
          status: 400, headers: { "Content-Type": "application/json", ...corsHeaders }
        });
      }

      const id = env.PERSISTENT_STATE_STORE.idFromName("boot-agent");
      const obj = env.PERSISTENT_STATE_STORE.get(id) as unknown as BootAgentDurableObject;
      const result = await obj.executeTask(task);

      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // ── GET /health ── System heartbeat
    if (url.pathname === "/health") {
      return new Response(
        JSON.stringify({ status: "online", worker: "botvibe-bootstrap-agent", ts: Date.now() }),
        { headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // ── GET / ── Root
    return new Response(
      JSON.stringify({
        service: "BotVibe.ai Bootstrap Agent Swarm",
        endpoints: ["/bootstrap", "/task", "/health"],
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  },
};
