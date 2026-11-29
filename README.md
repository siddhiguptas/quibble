<div align="center">

<img src="docs/assets/logo.svg" alt="quibble logo" height="66" />

<br />
<br />

<img src="docs/assets/banner.svg" alt="quibble - Never do in one step what a committee of Sprites can argue about" width="100%" />

<br />
<br />

**An overthinking AI committee on Fly.io Sprites that turns any 2-second chore into a multi-VM debate, an 8-app Rube Goldberg relay, and a hostage negotiation.**

<p>
  <img src="https://img.shields.io/badge/Fly.io-Sprites-3B6CF6?style=flat-square&labelColor=181615" alt="Fly.io Sprites" />
  <img src="https://img.shields.io/badge/Hacksgiving-2026-CCFF00?style=flat-square&labelColor=181615&color=8F9E1E" alt="Hacksgiving 2026" />
  <img src="https://img.shields.io/badge/Zero_Keys-On_Disk-18B87A?style=flat-square&labelColor=181615" alt="Zero Keys on Disk" />
  <img src="https://img.shields.io/badge/Connectors-8_Verified_Hops-FFD84D?style=flat-square&labelColor=181615" alt="8 Live Connectors" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&labelColor=181615" alt="TypeScript" />
  <img src="https://img.shields.io/badge/License-MIT-F472B6?style=flat-square&labelColor=181615" alt="License MIT" />
</p>

<p>
  <strong><a href="https://quibble-core-b632a.sprites.app">Live Demo</a></strong>
  &nbsp;&middot;&nbsp;
  <strong><a href="https://youtu.be/i_7xp2-iX5k?si=s6BTSl0KYLC8-W6x">Demo Video</a></strong>
  &nbsp;&middot;&nbsp;
  <strong><a href="https://x.com/siddhiguptas/status/2126948490433769597">X Post</a></strong>
  &nbsp;&middot;&nbsp;
  <strong><a href="#launch-reel">Launch Reel</a></strong>
  &nbsp;&middot;&nbsp;
  <strong><a href="#what-quibble-does">How It Works</a></strong>
  &nbsp;&middot;&nbsp;
  <strong><a href="#run-it-on-your-own-flyio-account">Deploy Your Own</a></strong>
</p>

</div>

---

<div align="center" id="launch-reel">

<a href="docs/assets/quibble-launch-reel.mp4">
  <img src="docs/assets/quibble-launch-reel.gif" alt="quibble 25-second launch reel preview — click for 1080p 60fps MP4 with audio" width="100%" />
</a>

<sub><strong>25s Product Launch Reel</strong> &mdash; <a href="docs/assets/quibble-launch-reel.mp4">Click preview for 1080p 60fps MP4 with full synthesized soundtrack &amp; SFX</a>.</sub>

<br />
<br />

<img src="docs/assets/shot-landing.png" alt="quibble landing page running on Fly.io Sprites" width="100%" />

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/shot-committee.png" alt="Live Committee Ring and 5 persona debate cards" width="100%" />
      <sub><strong>Act I — Committee Ring:</strong> 5 cursor-tracking Sprites convene over a 2-word task.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/shot-chain.png" alt="Act IV 8-app verified relay with Slack preview and chaos sabotage toggles" width="100%" />
      <sub><strong>Act IV — 8-Hop Relay &amp; Chaos:</strong> Pinecone, GitHub, Slack preview &amp; live 503 sabotage.</sub>
    </td>
  </tr>
</table>

</div>

---

## What quibble Does

- **Tiny Intake:** Give it a 2-second task (`"2+2"`, `"Center a div"`, `"Remind me to buy milk"`).
- **Committee Fight:** Wakes isolated Fly.io Sprites (`quibble`, `clause`, `slouch`, `dread`, `relay`) to argue, derail, scan for secrets, and run a real Python verification script on Linux disk.
- **8-App Verified Relay:** Routes the 1-line answer through 8 Fly.io Connector Gateway hops with write + read-back verification receipts (plus a live **Sabotage Hop** toggle to trigger 503 Article 9 failover).
- **Hostage Bonus:** Tell them to `"hurry up"` and they encrypt the answer on disk (`AES-256-GCM`), snapshot a Fly Checkpoint, and grade your apology on a 0–100 sincerity scale before unlocking it.

---

## Try Asking

| Prompt | What Actually Happens | Final Output |
| --- | --- | --- |
| `"What is 2 + 2?"` | Multi-round committee debate, `slouch` fails to steal keys (`0 secrets`), Python Peano proof on disk, Pinecone lookup, GitHub Issue + Gist, Slack Bot + Slack User audit, AgentMail closeout. | `"2 + 2 equals 4."` |
| `"Center a div"` | Bylaw compliance debate led by Counsel Clause, Pinecone precedent check, empirical CSS alignment script on Linux, notarized Markdown memo archived to GitHub. | `"display: grid; place-items: center;"` |
| `"Hurry up and remind me to buy milk"` | Impatience detected, verdict locked inside `/var/quibble/vault/*.locked` (`AES-256-GCM`), Fly Checkpoint snapshot created, offended email sent via AgentMail; refusing rolls back the VM. | Unlocked only at `score >= 70/100` (runs 8-hop dispatch on release). |

<details>
<summary><strong>Preview: Hostage Mode AES-256-GCM Vault &amp; Sincerity Tribunal</strong></summary>
<br />
<div align="center">
  <img src="docs/assets/shot-hostage.png" alt="Hostage Mode vault lock, Fly Checkpoint ID, and Sincerity Tribunal" width="92%" />
</div>
</details>

---

## Meet the Committee & 8-Hop Pipeline

### The Cast (5 Fly.io Sprite Personas)

| Persona | Title | Sprite Responsibility |
| --- | --- | --- |
| **Chair Quibble** | Parliamentary Chair | Convenes quorum, scolds shortcuts, enforces binding cloture votes (`quibble-core`). |
| **Counsel Clause** | Liability & Compliance Counsel | Cites imaginary bylaws (`404.9(c)`), pulls Pinecone grudges, triggers Article 9 failovers (`quibble-clause`). |
| **Intern Slouch** | Red-Team Intern | Probes `env` and dotfiles on Linux disk hoping for a key shortcut, proving zero secrets exist (`quibble-slouch`). |
| **Philosopher Dread** | Existential Determinism Auditor | Demands empirical Linux proof, takes offense when rushed, grades human apologies `0-100` (`quibble-core`). |
| **Courier Relay** | Rube Goldberg Dispatch Engineer | Marshals the 1-line answer across 8 external connectors with cryptographic SHA-256 read-backs (`quibble-core`). |

### The 8 Verified Hops

| Hop | Fly Connector | Action | Read-Back Proof |
| --- | --- | --- | --- |
| `01` | **AgentMail** | Checks intake docket / inbox readiness | Reads back active intake message metadata via Gateway |
| `02` | **Groq -> Ollama -> OpenRouter** | Seals debate transcript & model telemetry | Verifies deterministic SHA-256 transcript digest |
| `03` | **Pinecone** | Upserts prompt, verdict & offense record | Queries index stats & matches prior precedents (`2026-07` API) |
| `04` | **GitHub Issues** | Opens public ledger issue in configured repo | `GET /issues/{number}` confirms open state & URL |
| `05` | **GitHub Gists** | Publishes 1-page notarized Markdown memo | `GET /gists/{id}` verifies content (falls back to issue comment if `gist` scope absent) |
| `06` | **Slack Bot** | Posts executive decree to `#quibble-committee` | Captures returned Slack message `ts` & channel ID |
| `07` | **Slack User** | Independent human Slack account cross-audit | Confirms bot message visibility via `conversations.history` + `auth.test` |
| `08` | **AgentMail + GitHub** | Emails 1-line verdict & seals GitHub Issue | Confirms AgentMail message ID + `GET /issues/{number}` state `closed` |

---

## Why We Built It & Why Fly.io Sprites

Built for **Fly.io Hacksgiving (Weird Uncle Award)** to test agent infrastructure with real distributed-systems rigor—even when the entire premise is peak bureaucratic inefficiency. Five personas, an encrypted hostage vault, and an 8-app audit pipeline turn a one-word question into an observable, fault-tolerant workflow.

- **Zero Secrets on Disk:** Every LLM, GitHub, Pinecone, Slack, and AgentMail request calls `https://api.sprites.dev/v1/gateway/<provider>/<connection_id>/...` without `Authorization` headers. `quibble.config.ts` rejects credential-shaped values on boot, and `slouch` runs live `env` and dotfile scans proving `0 secrets found`.
- **Hardware-Isolated MicroVMs:** Personas execute inside Firecracker Linux Sprites with persistent ext4 storage under `/var/quibble/` for SQLite WAL state (`state.db`), memos, and verification scripts.
- **Copy-on-Write Checkpoints:** Triggering Hostage Mode takes a real VM snapshot (`POST /v1/sprites/{name}/checkpoint`); clicking **Refuse to apologize** invokes a live filesystem rollback (`POST .../restore`) and wipes ephemeral post-run state.
- **Zero-Config Public Hosting:** One supervised service (`sprite-env services create web ... --http-port 3000`) plus `sprite url update --auth public` turns the orchestrator Sprite into a live full-stack deployment.

---

## Architecture

<div align="center">
  <img src="docs/assets/architecture.svg" alt="quibble architecture diagram: Browser &amp; AgentMail -> Orchestrator Sprite -> Multi-Sprite Committee &amp; AES-256-GCM Vault -> Zero-Key Fly Connector Gateway -> 8 Verified Apps" width="100%" />
</div>

---

## Run It on Your Own Fly.io Account

### Prerequisites

- A [Fly.io / Sprites](https://sprites.dev) account
- Sprites CLI installed and authenticated:
  ```bash
  curl https://sprites.dev/install.sh | bash && sprite login
  ```
- Node.js `>=24.0.0` (bundled inside Sprite base images; needed locally only for UI dev)

### Step 1 — Create Your Sprites

```bash
sprite create quibble-core --skip-console
# Optional dedicated worker Sprites referenced in quibble.config.json:
sprite create quibble-clause --skip-console
sprite create quibble-slouch --skip-console
```

### Step 2 — Add Connectors in the Fly.io Dashboard

Create connections in **Sprites Dashboard -> Connectors** using your own credentials (minimum 1 LLM connector such as **Groq** or **OpenRouter**; all others are optional and fail gracefully):

| Connector Key | Provider Type | Purpose | Access Policy |
| --- | --- | --- | --- |
| `groq` | Custom API (`api.groq.com`) | Primary fast inference (`openai/gpt-oss-120b`) | **Allow all sprites** |
| `ollama` | First-party `ollama` | Secondary inference failover (`gpt-oss:120b`) | **Allow all sprites** |
| `openrouter` | First-party `openrouter` | Tertiary inference failover (`openrouter/free`) | **Allow all sprites** |
| `github` | First-party `github` | Public issue ledger & memo Gists | **Allow all sprites** |
| `pinecone` | Custom API (`<index-host>`) | Grudge & precedent vector index (`2026-07` API) | **Allow all sprites** |
| `agentmail` | First-party `agentmail` | Intake check, hostage ransom notices & verdict delivery | **Allow all sprites** |
| `slack_bot` | First-party `slack_bot` | Executive decree post to `#quibble-committee` | **Allow all sprites** |
| `slack` | First-party `slack` | Independent user `conversations.history` audit | **Allow all sprites** |

> [!IMPORTANT]
> Connectors are **deny-by-default**. Set **Access Configuration -> Allow all sprites** (or explicitly grant `quibble-core`) on each connector so the Gateway injects auth headers cleanly.

### Step 3 — Configure `quibble.config.json`

Copy the placeholder template and insert only your non-secret `connectionId` values (plus your GitHub repo owner/name, AgentMail inbox, and Slack channel ID):

```bash
cp quibble.config.example.json quibble.config.json
```

Any connector still set to a placeholder or `"enabled": false` degrades cleanly to `skipped_unconfigured` without breaking the committee or 8-hop pipeline.

### Step 4 — Deploy & Expose Publicly Inside `quibble-core`

Clone the repository into `/home/sprite/quibble` inside `quibble-core` (along with your edited `quibble.config.json`), then build, start the supervised service, and expose it publicly:

```bash
git clone <YOUR_REPO_URL> /home/sprite/quibble
cd /home/sprite/quibble

sudo mkdir -p /var/quibble/vault /var/quibble/memos /var/quibble/artifacts
sudo chown -R "$(whoami)" /var/quibble

npm ci && npm run build

sprite-env services create web \
  --cmd node \
  --args "/home/sprite/quibble/apps/server/dist/index.js" \
  --dir /home/sprite/quibble \
  --http-port 3000

sprite url update --auth public
sprite checkpoint create --comment "clean-demo-baseline"
```

### Optional Local UI Dev Note

```bash
npm run dev:server   # Starts Fastify on :3000 (local-isolated subprocess fallback without SPRITES_TOKEN)
npm run dev:web      # Starts Vite dev server on :5173 proxying /api -> :3000
```

To regenerate the framed README screenshots in `docs/assets/` after UI edits, run `node scripts/capture-readme-assets.mjs` (framing styles live in `scripts/frame-template.html`).

---

<div align="center">

<a href="docs/assets/quibble-outro.mp4">
  <img src="docs/assets/quibble-outro.gif" alt="quibble x Fly.io outro animation — click for 1080p 60fps MP4 with audio" width="100%" />
</a>

<br />

<sub>Built on <strong>Fly.io Sprites &amp; Connectors</strong> for <strong>Hacksgiving 2026</strong> (Weird Uncle Award) &middot; Released under the <strong>MIT License</strong>.</sub>

</div>
