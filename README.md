<p align="center">
  <img src="public/gw-logo.jpg" alt="GW — Ghost Writer" width="88" style="border-radius: 18px;" />
</p>

<h1 align="center">GW — Ghost Writer</h1>

<p align="center">
  <strong>A local-first editorial studio with living memory — write, illustrate, typeset, and publish Fiction &amp; Non-Fiction books alongside your favorite AI.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Local--First-Markdown%20%2B%20JSON-261e1a?style=flat-square" alt="Local-First" />
  <img src="https://img.shields.io/badge/Fiction%20%26%20Non--Fiction-Modular%20Studio-7c2d12?style=flat-square" alt="Fiction and Non-Fiction" />
  <img src="https://img.shields.io/badge/Vectors-Local%20bge--m3%201024d-4338ca?style=flat-square" alt="Local Vectors" />
  <img src="https://img.shields.io/badge/AI%20Native-Claude%20%C2%B7%20Codex%20%C2%B7%20Gemini%20%C2%B7%20Antigravity-1f2937?style=flat-square" alt="AI Native" />
  <img src="https://img.shields.io/badge/Export-A5%20PDF%20%2B%20Web%20Reader-0f766e?style=flat-square" alt="Export" />
</p>

<p align="center">
  <a href="#what-you-can-do">What You Can Do</a> •
  <a href="#quick-start">Quick Start</a> •
  <a href="#run-with-barão-launcher-recommended">Barão Launcher</a> •
  <a href="#connect-your-ai">Connect Your AI</a> •
  <a href="#publish--export">Publish &amp; Export</a> •
  <a href="#technical-reference">Technical Reference</a>
</p>

---

See [Local studio and release boundaries](docs/local-studio.md) for storage, draft recovery, MCP and distribution.

## Why Ghost Writer?

Writing a full book with AI usually breaks down after chapter three: tone drifts, characters change eye color, subplots vanish, and illustrations lose visual consistency.

**Ghost Writer** keeps your **entire book's living memory** right beside your chapters — locally on your machine, in plain Markdown and JSON. Write manually, dictate by voice, chat with built-in AI providers, or connect any MCP-compatible agent — the studio saves drafts to disk. Create named snapshots for important milestones.

---

## What You Can Do

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>✍️ Modular Fiction &amp; Non-Fiction Studio</h3>
      <p>Dedicated workspaces by work type (<code>bookKind</code>): <strong>Fiction</strong> (cast dossiers, 3×4 portraits, narrative pacing) and <strong>Non-Fiction</strong> (Concepts &amp; Practices in <code>concepts.json</code>, didactic density, prerequisite checks). Enforces pure collections, voice dictation, and live AI sync.</p>
    </td>
    <td width="50%" valign="top">
      <h3>🧠 Living Memory, Audits &amp; Local Vectors</h3>
      <p>Master-detail workspace for <strong>Threads / Pillars</strong>, <strong>Coherence Alerts</strong>, and <strong>Canon / Principles</strong>. Includes specialized AI audits with parallel subagents and a local <strong>1024d semantic vector index</strong> (<code>Xenova/bge-m3</code>) for concept coverage, chapter overlap detection, and <code>gw_semantic_search</code>.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🤖 Built-In AI Co-Author &amp; Multimodal Chat</h3>
      <p>Chat natively inside the studio using <strong>Claude</strong>, <strong>OpenAI Codex</strong>, <strong>Gemini</strong>, or <strong>Antigravity</strong> — or connect external clients via MCP. Paste multiple images (<code>Ctrl+V</code>), run parallel background subagents without blocking chat, and manage local vector models in Master Settings.</p>
    </td>
    <td width="50%" valign="top">
      <h3>🎨 A5 Typesetting, 6 Templates &amp; PDF</h3>
      <p>Live paginated A5 preview with <strong>6 editorial templates</strong> (3 Fiction + 3 Non-Fiction), multi-page tables with repeating headers, widow/heading protection, floated images, non-destructive SVG <strong>Duotone / B&amp;W filters</strong>, custom cover overlays/logo, and 1:1 PDF export.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🌐 Standalone Digital Web Reader</h3>
      <p>Export any book as a self-hosted <code>.zip</code> or folder with a zero-dependency Node micro-server. Chapters stay private on the server (streamed one at a time), with optional access code protection, themes, bookmarks, and browser-saved reading progress.</p>
    </td>
    <td width="50%" valign="top">
      <h3>📚 Collections, Translations &amp; Time Machine</h3>
      <p>Group multi-book series into shared-memory Collections (Tomes), manage translated editions side by side, and roll back any edit safely with automatic internal Git snapshots.</p>
    </td>
  </tr>
</table>

---

## Quick Start

For a separate local installation run `pnpm install:local` after installing dependencies. Start it with `node ~/.ghost-writer/writer.mjs`. The library stays outside versioned releases. See the [local studio, recovery and agent guide](docs/estudio-local.md) for update and rollback instructions.

For development in a checkout

> **Requirements:** [Node.js 22.18+](https://nodejs.org/) and [pnpm](https://pnpm.io/)

```bash
git clone https://github.com/colabcolibri/ghost-writer.git
cd ghost-writer
pnpm install
pnpm run dev
```

Open **`http://127.0.0.1:6010`** in your browser:

| Surface | URL |
| :--- | :--- |
| **Local library** | `http://127.0.0.1:6010/` |
| **Writing Studio** | `http://127.0.0.1:6010/?studio=1` |
| **Public showcase** | [Published reader](https://colabcolibri.github.io/ghost-writer/) |
| **Local MCP Endpoint** | `http://127.0.0.1:6010/mcp` |
| **Interactive MCP Guide** | `http://127.0.0.1:6010/mcp-guide` |

---

## Run with Barão Launcher (Recommended)

Don't want to keep terminal tabs open to start, stop, or inspect logs? Use **[Barão Launcher](https://github.com/colabcolibri/barao-launcher)** — a lightweight desktop service manager for macOS, Windows, and Linux.

### Fastest way (let your AI configure it via Barão MCP)

1. Download and install **[Barão Launcher](https://github.com/colabcolibri/barao-launcher)** and enable **Barão MCP** in your AI agent.
2. Clone this repo (or point to your local `ghost-writer` folder).
3. Paste this prompt into your AI agent:

```text
Using Barão MCP, register Ghost Writer in Barão Launcher pointing to my local
ghost-writer folder, with command "pnpm run dev", port 6010, and URL
"http://127.0.0.1:6010/?studio=1", then start the service.
```

### Manual setup in Barão Launcher

1. Open **Barão Launcher** → **Add App**.
2. Fill in:
   - **Name:** `Ghost Writer`
   - **Directory:** `/path/to/ghost-writer`
   - **Command:** `pnpm run dev`
   - **Port:** `6010`
   - **URL:** `http://127.0.0.1:6010/?studio=1`
3. Click **Start** — both the Writing Studio and the local MCP endpoint (`http://127.0.0.1:6010/mcp`) stay online together.

---

## Connect Your AI

You have **two ways** to work with AI in Ghost Writer — use either one or both together:

### 1. Built-In Studio AI (Fastest — No Setup Needed)

Open the floating **Studio AI Co-Author** drawer inside Ghost Writer (`/?studio=1`), click the **plug icon**, and connect your existing CLI account directly inside the app:

- **Claude** · **OpenAI Codex** · **Gemini** · **Antigravity**

Ghost Writer manages the MCP bridge, live book context, voice dictation, and parallel background subagents automatically — zero config files to edit.

### 2. Connect Any External AI Client via MCP

Prefer working from another client or IDE? Ghost Writer also runs a local **Model Context Protocol (MCP)** server (`127.0.0.1` only, zero auth needed locally) so any MCP-compatible assistant can read, edit, audit, typeset, and illustrate your books safely.

**Option A — Ask your AI to connect automatically:**

```text
Configure the "ghost-writer" MCP server in my AI client using Streamable HTTP
at http://127.0.0.1:6010/mcp.
```

**Option B — Add to your MCP config manually:**

```json
{
  "mcpServers": {
    "ghost-writer": {
      "url": "http://127.0.0.1:6010/mcp"
    }
  }
}
```

> Want to run MCP without opening the Studio UI? Run `pnpm run mcp` (serves on `http://127.0.0.1:6011/mcp`) or `node server/mcp-server.ts --stdio`. Full tool reference: [server/mcp/README.md](server/mcp/README.md).

---

## Publish & Export

From any book's **Overview**, you can publish in two formats with one click:

| Format | Best For | How It Works |
| :--- | :--- | :--- |
| **Export Book (PDF)** | Print, KDP, beta PDFs | 1:1 print-ready **A5 (14.8 × 21 cm)** PDF preserving exact pagination, fonts, paper color, hyphenation, duotone filters, and cover layout. |
| **Export Web Reader** | Online reading, launch pages, private beta readers | Downloads a self-contained **`.zip`** (or saves to `exports/gw-reader-<slug>/`) with a zero-dependency Node `server.mjs`, `Dockerfile`, and private `data/` folder. Run `node server.mjs` or deploy to Coolify, Fly.io, Render, Railway, or any VPS. |

---

## Sample Book Included

Ghost Writer ships with a complete bilingual example — ***A Arte da Escuta / The Art of Listening*** (`pt-BR` & `en`) — with 19 structured sections, full cast dossiers, 3×4 character portraits, living threads, canon facts, and an illustration plan. Open it in the **Reader** (`/?story=a-arte-da-escuta`) or inspect it inside the **Studio** (`/?studio=1`).

---

## Technical Reference

<details>
<summary><strong>📁 Project &amp; Book Folder Structure</strong></summary>

```text
├── books/                          # Local books & collections (Markdown + JSON + assets)
│   ├── <book-id>/                  # Standalone book (isolated .git history)
│   │   ├── book.json               # Metadata, bookKind, layoutConfig, coverConfig, agentContext
│   │   ├── characters.json         # Fiction cast dossiers & 3×4 visual references
│   │   ├── concepts.json           # Non-Fiction concepts, practices & case scenarios
│   │   ├── illustrations.json      # Scene-by-scene illustration / diagram plan
│   │   ├── threads.json            # Threads/pillars, canon/principles, coherence issues & audits
│   │   ├── .index/vectors.json     # Local semantic vector index (gitignored, 1024d bge-m3)
│   │   ├── conhecimento/           # Knowledge base files (Markdown, TXT, CSV)
│   │   ├── chapters/               # Original Markdown chapters
│   │   ├── translations/           # Translated editions (e.g. en/chapters/*.md)
│   │   └── assets/                 # Final illustrations & cover art
│   └── <collection-id>/            # Multi-book Collection (pure Fiction or Non-Fiction, unified .git)
│       ├── collection.json         # Collection metadata, bookKind & ordered Tome list
│       ├── characters.json         # Shared cast (Fiction) or concepts.json (Non-Fiction)
│       ├── threads.json            # Shared threads/pillars, canon & cross-book issues
│       ├── referencias/            # Shared knowledge base & references
│       └── tomes/                  # Individual Tome book folders
├── server/
│   ├── core/
│   │   ├── agent/                  # Embedded CLI runner, adapters, parallel subtask manager
│   │   ├── vectors/                # LocalVectorStore, bge-m3 1024d provider & semantic crossings
│   │   ├── book-service.ts         # Path-sandboxed book persistence & coexistence
│   │   ├── book-history.ts         # Internal Git snapshots, diffs & safe rollback
│   │   ├── collection-service.ts   # Collections, Tomes & bookKind purity enforcement
│   │   ├── threads-service.ts      # Threads/pillars, canon, coherence & audit runs
│   │   ├── knowledge-service.ts    # Book/collection knowledge base
│   │   ├── reader-exporter.ts      # Standalone Web Reader packager + micro-server generator
│   │   └── zip-builder.ts          # Zero-dependency Node DEFLATE ZIP builder
│   ├── mcp/                        # 33 Read/Mutate MCP tools & 4 editorial guides (gw://guide/*)
│   ├── books-api-plugin.ts         # Local Vite middleware API + /mcp + /api/vectors endpoints
│   └── mcp-server.ts               # Standalone MCP server (HTTP 6011 or --stdio)
├── src/
│   ├── i18n/                       # Typed internationalization (pt-BR & en)
│   ├── lib/                        # Editorial metrics, detector, duotone engine, vector client
│   └── modules/                    # Home, Reader, Library, Overview, Concepts, Characters, Threads, Agent
├── reader.html                     # Standalone Web Reader entry point
├── vite.reader.config.ts           # Lightweight reader-only build (~100 kB gzip)
└── scripts/publish-stories.mjs     # Compiles books/ into static public/published/ preview
```

</details>

<details>
<summary><strong>⚙️ Scripts &amp; Environment Variables</strong></summary>

| Command | Purpose |
| :--- | :--- |
| `pnpm run dev` | Starts Studio UI (`127.0.0.1:6010`) + local API + embedded MCP (`/mcp`) |
| `pnpm run build` | Builds and checks the local studio in `dist/` |
| `pnpm start:prod` | Serves the local build on loopback at port 6010 |
| `pnpm build:showcase` | Regenerates the allowlisted sample and builds the public site in `dist-showcase/` |
| `pnpm run build:reader` | Builds the lightweight standalone Web Reader bundle (`dist-reader/`) |
| `pnpm run mcp` | Runs standalone MCP server on `http://127.0.0.1:6011/mcp` |

**Optional environment variables:**
- `GW_BOOKS_DIR=/path/to/your/books` — store manuscripts outside the repository (e.g. a synced cloud folder).
- Inside exported Web Reader packages: `PORT`, `HOST`, `READER_ACCESS_CODE`, `READER_PROTECT_COPY`.

</details>

<details>
<summary><strong>🛠️ Tech Stack</strong></summary>

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, shadcn/ui (Radix Primitives)
- **Editorial & PDF Engine:** DOM-measured A5 pagination, native print iframe exporter, sRGB SVG `<feColorMatrix>` duotone engine
- **Backend, Vectors & AI Bridge:** Vite middleware API, Node 20+ native micro-server exporter, `@huggingface/transformers` (`Xenova/bge-m3` 1024d local ONNX embeddings), MCP (`@modelcontextprotocol/sdk` + `zod`), isolated per-book Git history

</details>

---

<p align="center">
  Created by <strong>Sérgio Luciano Jr.</strong> · <a href="https://sergioluciano.com">sergioluciano.com</a>
</p>
