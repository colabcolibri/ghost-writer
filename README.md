<p align="center">
  <img src="public/gw-logo.jpg" alt="GW — Ghost Writer" width="92" style="border-radius: 18px;" />
</p>

<h1 align="center">GW — Ghost Writer</h1>

<p align="center">
  <strong>A local-first editorial studio &amp; living memory workspace for writing Fiction and Non-Fiction books alongside your AI agents.</strong>
</p>

<p align="center">
  <a href="#features">Features</a> •
  <a href="#getting-started">Getting Started</a> •
  <a href="#connect-your-ai-via-mcp">MCP</a> •
  <a href="#example-story">Example Story</a> •
  <a href="#tech-stack">Tech Stack</a> •
  <a href="https://sergioluciano.com">Author</a>
</p>

---

## Why GW?

Writing a full book with AI usually breaks down as the manuscript grows: tone drifts, characters change details, world rules get forgotten, and visual style becomes inconsistent.

**GW (Ghost Writer)** solves this by acting as a clean, file-based studio that holds the **living memory of your book** right beside your Markdown chapters — so both **you** and **your favorite AI assistant** can write, edit, organize, and illustrate the same story without losing the thread.

- **Fiction & Non-Fiction:** switch `bookKind` between `fiction` and `nonfiction` to adapt UI labels, canon categories, and AI creation playbooks automatically.
- **You stay in control:** write and edit directly in the studio, dictate by voice, use the built-in AI CLI chat, or connect external MCP agents — watching every edit land live in the manuscript.
- **No lock-in:** everything is stored locally as human-readable JSON and Markdown files under `books/`.

---

## Features

### 1. Editorial Writing Studio & Live Sync
- **Frontmatter, Body Parts & Backmatter:** fixed editorial zones (`Frontmatter` with cover, acknowledgments, TOC; `Body` with collapsible Parts/folders; `Backmatter` with epilogue, afterword, about the author) and persistent sidebar state.
- **Write, Mapped & Editorial Modes:** distraction-free Markdown editor with autosave, Undo/Redo, continuous **Mapped Sequence** scrolling with automatic sidebar scroll-spy, inline passage marks, and global search.
- **Real-Time Live Sync & Voice Dictation:** watch changes made by AI agents appear immediately in the editor without refreshing, and dictate ideas directly into the studio chat using browser speech recognition.
- **Automatic Character Detection:** tracks character mentions across every chapter with aliases, case-sensitivity, and exclusion rules.

### 2. Built-In AI Studio Chat (BYO CLI)
- **Floating Studio Drawer:** chat directly inside the studio using your local CLI providers (**Claude**, **Codex**, **Gemini**, **Antigravity**) with isolated account management, model selection, persistent chat threads, and clickable links to chapters/issues.
- **Guided Book Creation Playbook:** step-by-step interview for starting new **Fiction** or **Non-Fiction** books from scratch (`gw://guide/book-creation`).

### 3. Invisible Threads, Living Canon & 6 AI Coherence Audits
- **Story Threads / Book Pillars (`threads.json`):** track narrative threads or non-fiction pillars beat-by-beat (`planted` → `developed` → `twist` → `resolved`) across chapters or entire collections.
- **Living Canon / Principles:** record world rules, geography, timelines, theses, principles, evidence, and case studies with `sourceChapterId`, external `sourceRef`, `status`, `tags`, and linked `relatedCharacterIds` / `relatedThreadIds`.
- **6 Specialized AI Audit Lenses + Auto X-Ray:** run focused audits (*Threads & Loose Ends*, *Continuity & Canon*, *Cast & Arcs*, *Timeline & Pacing*, *Narrative Voice*, *Cross-Book Series*) with full provenance (`auditRefs` popover) on every card and deterministic pacing/cast X-Ray charts.

### 4. Deep Cast Dossiers, 3×4 Portraits & Knowledge Base
- **Rich Character / Persona Dossiers:** structured sheets covering appearance, personality, writing identity & voice, story arc, notable quotes, and a dedicated **3×4 portrait** for visual consistency across illustrations.
- **Book Knowledge Base (`referencias/`):** store Markdown, TXT, and CSV research files inside the book or collection folder — inspectable in the UI and searchable by AI agents via MCP.

### 5. Collections & Tomes (Multi-Book Series)
- **Sequential Tomes:** group multiple books into a Collection (`collection.json` + `tomes/<bookId>/`), browse them together in the Library, and add new Tomes in sequence.
- **Shared Memory Across Volumes:** share recurring characters (`characters.json`), ongoing threads, canon facts (`threads.json`), and knowledge files across every Tome.
- **Safe Book Promotion:** convert any standalone book into **Tome I** of a new Collection without losing chapters, assets, or Git history.

### 6. Internal Git Version History & Visual Rollback
- **Automatic Safety Snapshots:** every MCP mutation records an automatic snapshot inside an isolated `.git` repository (`books/<id>/.git` for standalone books, or `books/<collectionId>/.git` unified across all Tomes in a collection).
- **Friendly Studio History UI:** inspect save points, view diffs, create manual save points, and restore previous versions with an automatic safety snapshot created before every rollback.

### 7. Shared Context & Illustration Plan
- **General Declarations (`agentContext`):** store genre & audience, narrative voice, world rules, visual style guide, and editorial constraints in `book.json` so any AI agent has full context before writing a single word.
- **Illustration Plan (`illustrations.json`):** track every planned scene (`Planned`, `In Review`, `Generated`, `Approved`), link characters and 3×4 reference images, and copy a complete Markdown briefing for an image or writing agent with one click.

### 8. A5 Typesetting & PDF Export
- **Live Editorial Preview:** DOM-measured continuous pagination in **A5 format (14.8 × 21 cm)** with adjustable typography, line height, and indentation.
- **Visual Cover Editor:** 4 cover layouts with customizable typography and light/dark text tones.
- **1:1 PDF Export:** print-ready PDF generation matching the live paginated preview.

### 9. Preview Story Reader
- **Full-Viewport (`100vh`) Reading Experience:** fixed header and chapter navigation footer with smooth internal scrolling.
- **Reader Comfort:** Paper, Sepia, and Night themes, adjustable font size (`14px–24px`), interactive table of contents, and automatic progress saving.
- **Bilingual UI & Independent Book Languages:** switch the interface (`PT | EN`) independently from the story's own language editions.

---

## Example Story Included

GW ships with a complete sample book — ***A Arte da Escuta / The Art of Listening (The Invisible Web)*** — available in both **Portuguese (`pt-BR`)** and **English (`en`)**, including:
- 19 structured sections & chapters
- Full character sheets and reference galleries
- 13 planned illustration scenes and approved cover art

You can explore it both in the **Preview Reader** (`?story=a-arte-da-escuta`) and inside the **Studio** (`?studio=1`).

---

## Getting Started

GW is intended for people who already have some familiarity with AI assistants (or want to start using them) to build stories locally. You can hand this repository directly to your AI agent to set up, or run it yourself:

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+)
- [pnpm](https://pnpm.io/)

### Run Locally

```bash
git clone https://github.com/colabcolibri/ghost-writer.git
cd ghost-writer
pnpm install
pnpm run dev
```

The Studio runs at `http://127.0.0.1:6010`:
- **Public Home:** `http://127.0.0.1:6010/`
- **Preview Reader:** `http://127.0.0.1:6010/?story=a-arte-da-escuta`
- **Writing Studio:** `http://127.0.0.1:6010/?studio=1`
- **Embedded MCP Endpoint:** `http://127.0.0.1:6010/mcp`

### Recommended: Manage Locally with Barão Launcher

If you don't want to keep terminal tabs open to start/stop GW and watch logs, we recommend using **[Barão Launcher](https://github.com/colabcolibri/barao-launcher)** — a lightweight desktop service manager (macOS, Windows, Linux):

1. Download or install **[Barão Launcher](https://github.com/colabcolibri/barao-launcher)** from GitHub.
2. Add a new app pointing to your `ghost-writer` folder with command `pnpm run dev` and port `6010`.
3. Start/stop the Studio with one click — your Writing Studio (`http://127.0.0.1:6010`) and MCP server (`http://127.0.0.1:6010/mcp`) stay online together.

### Custom Books Folder (`GW_BOOKS_DIR`)

By default, GW reads and saves books inside `./books` in the repository. To store your manuscripts in another directory (e.g. `~/Documents/MyBooks` or a synced folder), set `GW_BOOKS_DIR`:

```bash
GW_BOOKS_DIR=/path/to/your/books pnpm run dev
```

---

## Connect Your AI via MCP

GW includes a local **Model Context Protocol (MCP)** server with zero authentication (bound strictly to `127.0.0.1` with local-origin checks) so AI agents can inspect structure, read/edit chapters surgically, and update character sheets or illustration plans safely.

### Streamable HTTP (Default — No Hardcoded Paths)

When the Studio is running (`pnpm run dev` or via Barão Launcher), point your MCP client (Antigravity, Cursor, Claude, VS Code) to:

```json
{
  "mcpServers": {
    "ghost-writer": {
      "url": "http://127.0.0.1:6010/mcp"
    }
  }
}
```

Or run the standalone MCP server without opening the Studio (`pnpm run mcp` on `http://127.0.0.1:6011/mcp`).  
For `stdio` fallback (`node server/mcp-server.ts --stdio`) and the full tool catalog, see [server/mcp/README.md](server/mcp/README.md).

### Build Static Preview

```bash
pnpm run build
```

This compiles all books in `books/` (including chapters, translations, characters, illustrations, and assets) into `public/published/` and builds the production bundle into `dist/`.

---

## Project Structure

```text
├── books/                     # Your books & collections (JSON + Markdown + assets)
│   ├── a-arte-da-escuta/      # Standalone book (with its own .git history)
│   │   ├── book.json          # Metadata, cover config, bookKind, agentContext, translations
│   │   ├── characters.json    # Character/persona dossiers & 3×4 visual references
│   │   ├── illustrations.json # Scene-by-scene illustration plan
│   │   ├── threads.json       # Story threads/pillars, canon facts, coherence issues & audit runs
│   │   ├── referencias/       # Knowledge base files (Markdown, TXT, CSV)
│   │   ├── chapters/          # Original Markdown chapters
│   │   ├── translations/      # Translated editions (e.g. en/chapters/*.md)
│   │   └── assets/            # Final book illustrations & cover art
│   └── <collection-id>/       # Optional Collection (unified .git across all Tomes)
│       ├── collection.json    # Collection metadata & ordered Tome list
│       ├── characters.json    # Shared cast across every Tome
│       ├── threads.json       # Shared threads, canon & cross-book issues
│       ├── referencias/       # Shared collection knowledge base
│       └── tomes/             # Individual Tome book folders
├── scripts/
│   └── publish-stories.mjs    # Compiles books/ into static reader bundles
├── server/
│   ├── core/
│   │   ├── book-service.ts    # Shared persistence & path-sandboxed book service
│   │   ├── book-history.ts    # Internal Git snapshot, diff & safe restore
│   │   ├── collection-service.ts # Collections, Tomes & standalone-to-Tome migration
│   │   ├── threads-service.ts # Threads, Canon, Coherence issues & Audit runs
│   │   └── knowledge-service.ts # Book/collection knowledge base (referencias/)
│   ├── cli-agent/             # Embedded AI CLI runner (Claude, Codex, Gemini, Antigravity)
│   ├── mcp/                   # 40+ MCP tools & guides (books, chapters, threads, knowledge, history)
│   ├── books-api-plugin.ts    # Local Vite dev API (/api/books, /api/collections, /api/agent & /mcp)
│   └── mcp-server.ts          # Standalone MCP server (HTTP 6011 or --stdio)
└── src/
    ├── i18n/                  # Typed internationalization (pt-BR & en)
    └── modules/               # Home, Reader, Library, Overview, Editor, Threads, Agent, History, Illustrations
```

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, shadcn/ui (Radix Primitives)
- **PDF Generation:** jsPDF + DOM-measured A5 pagination
- **Local Persistence & AI Bridge:** Vite middleware API + MCP (`@modelcontextprotocol/sdk` + `zod`) sharing `server/core/book-service.ts`

---

## Author

Created by **Sérgio Luciano Jr.** — [sergioluciano.com](https://sergioluciano.com)
