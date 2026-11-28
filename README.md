# quibble

**The Overthinking Committee on Fly.io Sprites** — built for the Fly.io Hacksgiving Hackathon.

Give `quibble` any two-second chore (`"Center a div"`, `"Remind me to buy milk"`, `"What is 2 + 2?"`). Five isolated persona Sprites wake up, bicker across three parliamentary rounds plus an off-topic derailment, attempt to steal API keys from disk (proving zero secrets exist), verify the answer with a Python script on Linux, and route a single-sentence verdict across 8 write-then-read-back verified Fly Connectors.

If you dare rush them (`"Hurry up"`), the committee encrypts your verdict on disk with AES-256-GCM, snapshots the VM with a Fly Sprite Checkpoint, emails an offended notice via AgentMail, and holds your answer hostage until you score `>= 70/100` on their Sincerity Tribunal (or click **Refuse to apologize** to trigger a real Checkpoint Restore).

---

## Architecture Highlights

- **Zero API Keys on Disk:** `quibble` never stores external credentials in `.env` or source code. Every external request calls `https://api.sprites.dev/v1/gateway/<provider>/<connection_id>/<path>` with zero `Authorization` headers; Fly's gateway authenticates the calling Sprite identity and injects credentials server-side.
- **Monorepo Layout:**
  - `packages/shared`: Zod schemas for domain telemetry, 8-hop receipts, hostage state, and SSE events (`@quibble/shared`).
  - `apps/server`: Fastify 5 + Node 24 (`node:sqlite` WAL store, AES-256-GCM Hostage Vault, `GatewayClient`, Groq -> OpenRouter `LLMRouter`, `SpriteFleetManager`, `ChainEngine`, and `@fastify/static` SPA serving).
  - `apps/web`: React 19 + Vite + Tailwind CSS + Framer Motion + Lenis + `@phosphor-icons/react` landing page (`/`) and 3-pane committee workspace (`/app`).

---

## Configuring Connectors in the Fly.io Dashboard

1. Copy the non-secret template:
   ```bash
   cp quibble.config.example.json quibble.config.json
   ```
2. In the **Fly.io / Sprites Dashboard -> Connectors**, create connections for:
   - **Groq (Custom API):** `base_api_url = https://api.groq.com`, `auth_method = header` (`Bearer <GROQ_API_KEY>`).
   - **Ollama (First-party):** Secondary inference failover (`gpt-oss:120b`).
   - **OpenRouter (First-party):** Automatic failover model `openrouter/free`.
   - **GitHub (OAuth):** Target ledger repository (`repoOwner`, `repoName`) for public issues & Gist/comment notarized memos.
   - **Pinecone (Custom API):** `base_api_url = https://<your-index-host>`, `auth_method = custom_header` (`Api-Key`), Documents API `2026-07`.
   - **AgentMail (First-party):** Committee inbox (`inboxId`).
   - **Slack Bot (`slack_bot`):** Executive broadcast bot posting decrees to the configured channel.
   - **Slack User (`slack`):** Independent human Slack account cross-verifying bot messages via `conversations.history` and `auth.test`.
3. Grant your Sprites (`quibble-core`, `quibble-chair`, `quibble-clause`, `quibble-slouch`, `quibble-dread`, `quibble-relay`, `quibble-worker`) access under each connector's **deny-by-default access policy**.
4. Paste ONLY the non-secret `connectionId` strings and repo/channel metadata into `quibble.config.json`. `quibble.config.ts` automatically scans and rejects any API key or secret token placed in config.

---

## Deploying to a Fly.io Sprite

Copy the repository into `/home/sprite/quibble` inside your primary Sprite (`quibble-core`) and run:

```bash
chmod +x scripts/deploy-sprite.sh
./scripts/deploy-sprite.sh
```

`scripts/deploy-sprite.sh` executes:
```bash
npm ci && npm run build
sprite-env services create web --cmd node --args "apps/server/dist/index.js" --dir /home/sprite/quibble --http-port 3000
sprite config update --url-auth public
sprite checkpoint create --comment "clean-demo-baseline"
```

---

## Local Development & Verification

```bash
# Typecheck all workspaces
npm run typecheck

# Run backend unit & integration tests (node:sqlite, AES-256-GCM vault, chaos rerouting, Fastify + SSE)
npm test

# Build shared, server, and web SPA
npm run build

# Start unified production server on port 3000 (serves /api/* and built React SPA)
PORT=3000 node apps/server/dist/index.js
```

When child Sprite management credentials (`SPRITES_TOKEN`) are absent in local dev, `SpriteFleetManager` runs real isolated child subprocesses and local disk snapshots, reporting `executionMode: "local-isolated"` transparently in all telemetry.
