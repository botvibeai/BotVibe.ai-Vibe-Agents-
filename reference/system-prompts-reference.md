# System Prompts Reference Index
# Source: https://github.com/botvibeai/system_prompts_leaks
# Saved: 2026-07-02 for reference use in BotVibe.ai agent swarm build
#
# PURPOSE FOR THIS PROJECT:
# These extracted system prompts are reference material ONLY.
# They are NOT to be run as agents. They are studied to understand:
#   1. How leading AI systems structure their agent instructions
#   2. What tool definitions, persona constraints, and routing logic look like
#   3. How to write better system prompts for Orca, Linea-1, and swarm agents
#   4. Patterns from Claude Code, Codex, Cursor that map to our skill system

---

## Repository Structure

| Folder | Contents |
|--------|----------|
| Anthropic/ | Claude Fable 5, Opus 4.8, Claude Code, Claude Design, Cowork, Desktop |
| OpenAI/ | GPT-5.5 Thinking/Instant/API, Codex, o3, o4, Canvas, Memory tools |
| Google/ | Gemini 3.5 Flash, Antigravity CLI |
| Cursor/ | Cursor agent system prompt |
| Microsoft/ | VS Code Copilot agent, macOS Copilot app |
| xAI/ | Grok Expert |
| Perplexity/ | Perplexity Computer |
| Meta/ | Meta AI prompts |
| Notion/ | Notion AI |
| Mistral/ | Mistral prompts |
| Misc/ | Docker Gordon AI, Zed editor |

## Key Files of Interest for BotVibe Swarm Design

### Agent Orchestration Patterns
- [Claude Code Opus 4.8](https://github.com/botvibeai/system_prompts_leaks/blob/main/Anthropic/Claude%20Code/claude-code-opus-4.8.md)
  → How Claude Code handles multi-step tool use, planning mode, and file editing
- [Glob Tool](https://github.com/botvibeai/system_prompts_leaks/blob/main/Anthropic/Claude%20Code/glob-tool.md) / [Grep Tool](https://github.com/botvibeai/system_prompts_leaks/blob/main/Anthropic/Claude%20Code/grep-tool.md)
  → Discrete skill definitions — matches our skill.* pattern in Orca
- [Deferred Tools](https://github.com/botvibeai/system_prompts_leaks/blob/main/Anthropic/Claude%20Code/deferred-tools.md)
  → How long-running tasks are queued — relevant to Linea-1 pipeline design
- [Cowork Dispatch](https://github.com/botvibeai/system_prompts_leaks/blob/main/Anthropic/claude-cowork-dispatch.md)
  → Multi-agent dispatch patterns — directly applicable to Orca routing logic

### Memory System Patterns
- [OpenAI Memory Tool](https://github.com/botvibeai/system_prompts_leaks/blob/main/OpenAI/tool-memory-bio.md)
  → How memory read/write is structured for personal AI — reference for HuMem.cloud
- [Advanced Memory](https://github.com/botvibeai/system_prompts_leaks/blob/main/OpenAI/tool-advanced-memory.md)
  → Advanced memory search and retrieval — maps to ReMemory.cloud design

### Planning & Reasoning Patterns
- [Codex Plan Mode](https://github.com/botvibeai/system_prompts_leaks/blob/main/OpenAI/Codex/plan_mode.md)
  → How to structure a plan-then-execute loop — maps to Orca's humanGate pattern
- [GPT-5.5 Thinking](https://github.com/botvibeai/system_prompts_leaks/blob/main/OpenAI/gpt-5.5-thinking.md)
  → Extended reasoning structure for complex tasks

### Tool Definition Patterns
- [Gemini 3.5 Flash Tools](https://github.com/botvibeai/system_prompts_leaks/blob/main/Google/gemini-3.5-flash-tools.json)
  → JSON tool schema definitions — reference for Orca skill registry schema
- [Antigravity CLI](https://github.com/botvibeai/system_prompts_leaks/blob/main/Google/antigravity-cli.md)
  → Google's Antigravity agent (the model powering our current session)

### Persona & Style
- [Claude Fable 5](https://github.com/botvibeai/system_prompts_leaks/blob/main/Anthropic/claude-fable-5.md)
  → Tone and persona constraints for public-facing agents
- [Codex Friendly Persona](https://github.com/botvibeai/system_prompts_leaks/blob/main/OpenAI/Codex/personality_friendly_gpt-5.5.md)
  → Personality layer design for CostImplodeAI agents (Aria, Nova, Kai, Maya, Sage, Rex)

## How to Read These for BotVibe

When building system prompts for BotVibe swarm agents, study:
1. How tools are defined (name, description, parameters, output)
2. How planning/reasoning is gated before action
3. How memory retrieval is structured
4. How multi-agent dispatch is described
5. What safety constraints look like in production systems

These inform our Orca cognitive engine prompt, skill registry schema, and 
Linea-1 deployment gate design — without copying any proprietary content.
