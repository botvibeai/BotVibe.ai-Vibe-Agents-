# Cloudflare Agent Setup — Official Tooling Guide
# Source: https://developers.cloudflare.com/agent-setup/prompt.md
# Saved: 2026-07-02 for reference use in BotVibe.ai agent swarm build
#
# PURPOSE FOR THIS PROJECT:
# These are the official Cloudflare MCP server URLs and skill install commands.
# The swarm agents (Orca, Linea-1, Bootstrap) can leverage these MCP endpoints
# for Cloudflare API access, documentation lookup, binding queries, and observability.
# DO NOT run these blindly — they are reference for integration when needed.

---

## What This Covers
These are official instructions from Cloudflare to set up a good AI development 
environment for building and deploying on the Cloudflare platform.

## Cloudflare MCP Server Endpoints

These remote MCP servers can be registered in any agent configuration:

| Server | URL | Auth |
|--------|-----|------|
| cloudflare (API) | https://mcp.cloudflare.com/mcp | OAuth |
| cloudflare-docs | https://docs.mcp.cloudflare.com/mcp | Public (no auth) |
| cloudflare-bindings | https://bindings.mcp.cloudflare.com/mcp | OAuth |
| cloudflare-builds | https://builds.mcp.cloudflare.com/mcp | OAuth |
| cloudflare-observability | https://observability.mcp.cloudflare.com/mcp | OAuth |

## MCP Config for Cursor / VS Code Copilot / Generic Agents

Add to `.cursor/mcp.json` or `.vscode/mcp.json` under `"mcpServers"`:

```json
{
  "mcpServers": {
    "cloudflare": { "url": "https://mcp.cloudflare.com/mcp" },
    "cloudflare-docs": { "url": "https://docs.mcp.cloudflare.com/mcp" },
    "cloudflare-bindings": { "url": "https://bindings.mcp.cloudflare.com/mcp" },
    "cloudflare-builds": { "url": "https://builds.mcp.cloudflare.com/mcp" },
    "cloudflare-observability": { "url": "https://observability.mcp.cloudflare.com/mcp" }
  }
}
```

OAuth triggers automatically on first Cloudflare tool use.

## Skills Install (for Claude Code / Codex-style agents)

```
npx -y skills add cloudflare/skills --skill '*' --yes --global
```

## Codex-style Registration

```
codex mcp add cloudflare --url https://mcp.cloudflare.com/mcp
codex mcp add cloudflare-docs --url https://docs.mcp.cloudflare.com/mcp
codex mcp add cloudflare-bindings --url https://bindings.mcp.cloudflare.com/mcp
codex mcp add cloudflare-builds --url https://builds.mcp.cloudflare.com/mcp
codex mcp add cloudflare-observability --url https://observability.mcp.cloudflare.com/mcp
codex mcp login cloudflare
```

## Notes for BotVibe Swarm Integration

- The `cloudflare-docs` MCP is PUBLIC — no auth needed. Orca can query it directly
  for Worker API documentation during build tasks.
- The `cloudflare-bindings` MCP is useful for Linea-1 to introspect existing Worker
  bindings (D1, R2, Durable Objects) before making changes.
- The `cloudflare-observability` MCP is useful for the System Health skill to pull
  real-time Worker logs and error rates from the Cloudflare dashboard.
- OAuth for the main `cloudflare` MCP would replace our manual Bearer token approach
  for higher-privilege operations.

## Official Reference Links

- CF API MCP: https://github.com/cloudflare/mcp
- Other CF MCPs: https://github.com/cloudflare/mcp-server-cloudflare
- CF Skills: https://github.com/cloudflare/skills
- CF Docs: https://developers.cloudflare.com
