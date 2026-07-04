# BotVibe.ai – Vibe Agents

[![Live Console](https://img.shields.io/badge/Live%20Console-✅-brightgreen)](https://7ad107b9.botvibe-console.pages.dev)

## Overview

This repository contains the **Vibe Agents** for the BotVibe.ai platform. The agents power the core swarm:

- **Orca Cognitive Engine** – planning & reasoning worker
- **Linea‑1** – execution/assembly worker
- **HuMem Cloud** – episodic memory storage (bound via `HUMEM_ENDPOINT`)
- **Operator Console** – premium glass‑morphic UI built with Vite/React that visualises the swarm state.

All workers are deployed to **Cloudflare Workers** and communicate through the `humem.cloud` endpoint.

## Quick start (for paying customers)

1. **Clone the repo**
   ```bash
   git clone https://github.com/botvibeai/BotVibe.ai-Vibe-Agents-.git
   cd BotVibe.ai-Vibe-Agents-
   ```
2. **Install dependencies**
   ```bash
   npm install   # installs both frontend and worker deps
   ```
3. **Configure secrets** – you must set the Cloudflare account ID, API token, and the `COSTIMPLODE_GATEWAY_KEY` secret via `wrangler`:
   ```bash
   wrangler secret put CF_ACCOUNT_ID
   wrangler secret put CF_API_TOKEN
   wrangler secret put COSTIMPLODE_GATEWAY_KEY
   ```
4. **Deploy**
   ```bash
   # Deploy workers
   cd orca && npx wrangler deploy && cd ..
   cd linea-1 && npx wrangler deploy && cd ..

   # Deploy the console UI to Cloudflare Pages
   cd frontend && npm run build && npx wrangler pages deploy dist --project-name botvibe-console
   ```
5. **Access**
   - Workers: `https://<worker>.workers.dev`
   - Console: `https://botvibe.ai` (custom domain) or the generated `*.pages.dev` URL.

## License & Usage

The code is **proprietary**. Use is permitted **only** for customers who have purchased a commercial license from BotVibe.ai. See the `LICENSE` file for details.

## Support

For licensing or technical support, contact **support@botvibe.ai**.
