<p align="center">
  <img src="public/gw-logo.jpg" alt="Ghost Writer" width="88" />
</p>

<h1 align="center">Ghost Writer</h1>

<p align="center">
  A local writing studio for fiction and nonfiction.<br />
  Plan, write, illustrate, review and publish books in chapters or interactive scenes.
</p>

<p align="center">
  <a href="https://colabcolibri.github.io/ghost-writer/">Explore the studio</a> ·
  <a href="https://colabcolibri.github.io/ghost-writer/?story=a-arte-da-escuta">Read a book</a> ·
  <a href="https://colabcolibri.github.io/ghost-writer/published/gamebooks/a-frequencia-das-aguas.html">Play a gamebook</a> ·
  <a href="#quick-start">Install locally</a>
</p>

**Em português** · [Instalar e usar o estúdio](docs/estudio-local.md) · [Criar um livro-jogo](docs/ficcao-interativa.md) · [Compartilhar fontes entre volumes](docs/conhecimento-da-colecao.md)

## What you can do

Ghost Writer keeps the manuscript, the decisions behind it and the material you used to write it in one library on your computer. Write in a browser with the studio running locally. You can draft, review, play and export without an AI account.

| In the studio | How it helps |
| --- | --- |
| [Fiction](#fiction) | Keep character portraits, story threads, illustrations and established facts beside the chapter you are writing. |
| [Nonfiction](#nonfiction) | Plan the reader’s progress from a first definition to a practical exercise. Check prerequisites and coverage. |
| [Gamebooks](#gamebooks) | Give the reader choices, remember previous decisions and test paths through a story or a teaching scenario. |
| [Research and collections](#research-and-collections) | Collect files, findings and citations for one book or share them across a series. |
| [Editing and review](#editing-and-review) | Compare drafts, search by meaning, track continuity and manage translated editions. |
| [Coauthor and MCP](#coauthor-and-mcp) | Dictate a prompt, attach images, run editorial checks or connect an external agent. |
| [Design and publication](#publish-and-export) | Lay out pages, style illustrations and export a PDF or a digital reader. |

## Try the published examples

GitHub Pages hosts a [read-only preview](https://colabcolibri.github.io/ghost-writer/?studio=1). Both examples open in your browser without an installation. Use the local studio to edit a manuscript.

| Edition | What to try |
| --- | --- |
| [**A Arte da Escuta / The Art of Listening**](https://colabcolibri.github.io/ghost-writer/?story=a-arte-da-escuta) · Portuguese and English | Follow Nilo through Nexália, switch languages and explore the illustrated chapters. The [sample volume](examples/library/a-arte-da-escuta/tomes/a-arte-da-escuta) includes the cast, threads, illustration plan and translations. |
| [**A frequência das águas**](https://colabcolibri.github.io/ghost-writer/published/gamebooks/a-frequencia-das-aguas.html) · Portuguese | Help Lia decide what to put on air during the radio station’s last broadcast. Listen to a tape or head for the ferry. Your earlier choices change which of four endings you can reach. [Try the numbered PDF](https://colabcolibri.github.io/ghost-writer/published/gamebooks/a-frequencia-das-aguas.pdf) or [read the source](examples/a-frequencia-das-aguas.ghost). |

## Quick start

Install [Node.js](https://nodejs.org/) 22.18 or later, [pnpm](https://pnpm.io/) and Git. The repository includes the compiled Ghost runtime packages needed by Writer.

```bash
git clone https://github.com/colabcolibri/ghost-writer.git
cd ghost-writer
pnpm install --frozen-lockfile
pnpm dev
```

Open [the local library](http://127.0.0.1:6010/). The development command starts the interface and the API together. The API restarts when its imported server files change. If you already have an older API running on port 6110, restart it once to pick up the watcher. Keep the studio on loopback.

**Your working library** defaults to `books/` in development. Git ignores the entire directory, including books named like the public examples. You can also choose a folder outside the checkout in Settings or set `GW_BOOKS_DIR`. Changing the folder leaves existing files in place.

**Public examples** live in `examples/library/`. To edit the sample privately, copy its collection folder to your working library only if that collection does not already exist. Keep a separate backup of your library. Before upgrading an older checkout with local edits to the formerly tracked sample, back up `books/a-arte-da-escuta/` outside the repository.

**Publishing software** leaves the working library out of the Pages build. To update the public story, review and copy only the intended chapter files, translations, metadata and assets into the approved edition under `examples/library/`. Run `pnpm build:showcase` and review the diff before pushing. All files committed to this repository are public, including files outside the Pages site.

### Install a separate local copy

After installing dependencies, run the following from the checkout. Stop the development server first if it is using port 6010.

```bash
pnpm install:local
node ~/.ghost-writer/writer.mjs
```

The installer prints the launcher path. By default, releases live in `~/.ghost-writer/releases/` and the installed library starts in `~/.ghost-writer/data/books/`. To update, pull the latest code, install the locked dependencies again, rerun `pnpm install:local` and restart the launcher. To switch back to the previous release, run `pnpm rollback:local` and restart. This changes the application version and leaves library data in place.

Open **Sources** on a new coauthor request to check which passages, chapters, character or concept cards, research, enabled materials and earlier requests the Writer selected. Automatic semantic fallback uses cached local models only.

Chat history uses Node’s built-in SQLite under `~/.gw/writer-conversations/`. To see the same books and chats in development and in the installed app, use the same library directory (`GW_BOOKS_DIR`) and profile (`GW_HOME_DIR`). See [local storage, backups and coauthor context](docs/recuperacao-coautor.md).

### Run with Barão Launcher

In [Barão Launcher](https://github.com/colabcolibri/barao-launcher), select **Add App**, choose the checkout as the working directory and use `pnpm dev`, port `6010` and URL `http://127.0.0.1:6010/`. For a separate local installation, use the launcher command printed by the installer instead.

With Barão MCP enabled, you can also ask your agent to set up the development checkout.

```text
Register Ghost Writer in Barão Launcher using this checkout as the working
directory. Start it with pnpm dev on port 6010 and open http://127.0.0.1:6010/.
```

## Choose a manuscript

Choose **fiction** or **nonfiction** to set the editorial tools. Then choose a **linear book** for chapters in reading order or a **gamebook** for scenes connected by choices. Either format can belong to a collection. Adapting a linear book to a gamebook creates a separate copy and keeps the original intact.

### Fiction

Organize parts and chapters, then build a cast with dossiers and portrait references. Record what a character knows, where a clue appears and when a thread should resolve. Use canon and coherence alerts to investigate contradictions. Keep an illustration plan next to the text so the same character or location stays recognizable across chapters.

### Nonfiction

Organize the argument around pillars, concepts and practices. Link them to chapters and check where readers first encounter each idea. For a handbook, for example, check whether you introduce a method before asking readers to apply it. Review concept coverage, repetition and the density of new material across the book.

### Gamebooks

Write a full scene, add a choice and create its destination or link to an existing scene. Mark plot milestones, inspect branches on the map and play through the consequences. The visual editor and Ghost Script share one manuscript. Use the audit to find unreachable scenes, missed milestones and failed route tests.

[Build your first gamebook](docs/gamebooks.md) · [Ghost Script reference in Portuguese](docs/ficcao-interativa.md) · [100-passage example](examples/os-nomes-do-mar.ghost)

## Research and collections

Open **Collection settings** in the library to set voice, audience, world rules or methodology, illustration style and editorial guidance. Each volume can override individual fields. Use **Cast** for recurring characters and visual references or **Concepts** for nonfiction. Choose **Move to collection** on an existing entry to share it across linear books and gamebooks. See the [collection settings guide in Portuguese](docs/configuracoes-da-colecao.md).

Open **Knowledge** on a collection to add material before creating its first volume. From a book, open **Organize → Knowledge** or use the book menu. Choose **This book** or **Collection** when adding a file or a reference.

- **Materials** holds notes, Word documents, PDFs and text or data files. Moving a file to a collection preserves its relative path. A name conflict stops the move.
- **Research** keeps questions, findings, sources and gaps together. Crossref receives the query you submit. Review the results before citing them.
- **Sources** lets you add bibliographic references and export a deduplicated bibliography of checked sources. Moving a research record shares all its sources and preserves the original chapter links.

Shared edits affect every volume. See [collection knowledge](docs/conhecimento-da-colecao.md) for scope, conflicts and what happens when a book leaves a collection.

## Editing and review

- **Manuscript.** Draft chapters in Markdown, rearrange the structure and switch to a paginated preview. Compare versions before restoring text. Create named snapshots in History at editorial milestones.
- **Continuity.** Review threads, open issues and established facts across the series. Use the [editorial evaluation guide](docs/editorial-evaluation.md) to understand the review criteria.
- **Local semantic search.** Configure an embedding model in Settings and index the book. Look for related passages, overlapping chapters or gaps in concept coverage. The initial model download requires a connection.
- **Translations.** Maintain language editions alongside the original. Check translated titles, chapter text and reading order in the reader before publication.

### Local version history

The Writer uses Ghost Core's Git storage. A standalone book has its own repository. Volumes share their collection's repository. Saving changed gamebook text, accepting a proposal or saving a chapter records the edit locally. The editor also reports when the file was saved but Git failed. A local commit does not push your work to a remote.

- In a gamebook, open **Versions** to compare a commit with the saved manuscript. Open it as a draft and save to record a new version of that manuscript alone. Earlier safety copies remain available separately.
- For a linear book, open chapter history to compare a saved chapter with an earlier revision.
- These file views cover up to 100 recent commits for the current file path. The book menu opens the broader repository history. Restoring a whole collection there can affect other volumes.

## Coauthor and MCP

Use **Coauthor** to connect a configured Claude, Codex, Gemini or Antigravity CLI. Review which book context and attachments you are sending to the provider. You can set editorial preferences, choose skills, request a review or inspect proposed edits.

If a connection drops, reopen the same book to reconnect. After a server restart, review the recovered answer and any unconfirmed actions before continuing. See [Coauthor recovery and local retention](docs/recuperacao-coautor.md).

Use the [built-in skills](skills) for author voice, pacing, nonfiction structure, continuity, source checks, formatting and editorial review. The chat accepts images and voice dictation where supported. Background tasks let you keep working during longer reviews.

The [gamebook skill](skills/gamebook/SKILL.md) and [authoring manual](skills/gamebook/references/manual.md) describe how the agent reads the saved story, checks routes and proposes changes. You can try a proposal as a draft or explicitly ask the coauthor to save a validated edit directly. The coauthor can also compare versions, update private review notes and prepare a local export.

To use an external service from the coauthor, open **Studio → MCP connections** in the library or **Preferences → MCP connections** in a book. Register a Streamable HTTP or stdio server, test it and grant specific tools. For HTTP authentication, sign in with OAuth on supported servers or set a private authorization header. The coauthor can also register a pending connection for your book or collection. See [External MCP connections](docs/conexoes-mcp.md).

For an external MCP client, configure a project-specific command with an absolute path and the book ID from the studio URL.

```json
{
  "mcpServers": {
    "ghost-writer": {
      "command": "node",
      "args": ["/absolute/path/ghost-writer/server/mcp-server.ts", "--stdio", "--book", "<book-id>"]
    }
  }
}
```

Use the same library folder as the studio. A scoped session includes the other volumes in the selected collection. The public `/mcp` endpoint serves guides only. For scoped HTTP, run `node server/mcp-server.ts --book <book-id>` and keep the printed URL private. See the [MCP guide](server/mcp/README.md) for read plans, tools and permissions.

## Publish and export

Preview the chapter manuscript on A5 pages. Choose an editorial template, adjust typography and paragraph spacing, and check headings, tables and page breaks. Style the cover and apply monochrome or duotone treatments without changing the original artwork.

| Edition | Output |
| --- | --- |
| Linear book | Paginated A5 PDF or a web reader package with a Node server, assets and optional access code. |
| Digital gamebook | Offline HTML, a static website ZIP or a Node reader package. Readers can save progress, revisit decisions and transfer a saved game as JSON. |
| Printed gamebook | A5 PDF with numbered sections, linked choices and page references. Keep manuscript order or shuffle sections with a repeatable seed. Continuous layout lets sections share a page. |

The print engine can expand finite story states into numbered sections. Dice rolls require the manual tracking proof or a digital edition. Automatic print expansion stops at 3,000 sections or 30,000 transitions. A partial audit does not establish that every route works. Check the generated PDF and test the important paths before release.

For a self-hosted chapter reader, unpack the exported ZIP and run `node server.mjs` in the package directory. The reader offers themes, bookmarks and browser-saved progress. The server accepts `HOST`, `PORT`, `READER_ACCESS_CODE` and `READER_PROTECT_COPY`.

Export creates local files. The offline gamebook contains the playable story, including alternative paths. Keep unreleased editions private.

## Technical reference

The interface uses React, TypeScript, Vite, Tailwind CSS and Ghost UI. The local Node API manages the library, revisions, publishing and agent sessions.

| Path | Contents |
| --- | --- |
| `books/<id>/` | `book.json`, Markdown chapters or `narrative.ghost`, editorial JSON, assets and translations. Collection volumes live under `books/<collection>/tomes/`. |
| [src/modules](src/modules) | Library, chapter and scene editors, research, art direction, review, reader and public homepage. |
| [src/lib/editorial](src/lib/editorial) | Page templates and shared layout settings. |
| [narrative](narrative) | Ghost Script compiler, runtime, route checks and print expansion. |
| [server/core](server/core) | Persistence, history, local vectors, coauthor, reader packaging and PDF generation. |
| [server/mcp](server/mcp) | Tools, guides and scope checks for MCP clients. |

## Development and recovery

| Command | Purpose |
| --- | --- |
| `pnpm test` | Run the automated tests, including story compilation, scoped MCP, editorial review and export. |
| `pnpm check` | Check UI conventions and TypeScript projects. |
| `pnpm build` | Build and verify the local studio in `dist/`. |
| `pnpm build:reader` | Build the linear web reader in `dist-reader/`. |
| `pnpm start:prod` | Serve the built studio and API locally. |
| `pnpm build:showcase` | Regenerate `public/published/` and build the static sample site in `dist-showcase/`. |

The [Pages workflow](.github/workflows/deploy.yml) runs on pushes to `main`. Review changes to the public samples before pushing. The [chapter publisher](scripts/publish-stories.mjs) builds the chapter catalog. The [gamebook publisher](scripts/publish-gamebook.mjs) renders only the [selected example](src/lib/showcase-gamebook.ts) as HTML and PDF. Local gamebooks stay out of both pipelines.

Back up the entire library, including hidden history folders. Browser drafts can help recover unsaved edits on the same device, profile and port. Use **More tools → Saved versions** to compare earlier gamebook manuscripts and restore one as a draft.

- [Local studio, backups and distribution](docs/local-studio.md)
- [Ghost Script engine](narrative/index.ts) and [visual editor](src/modules/narrative/Studio.tsx)
- [Print fonts and attribution](server/fonts/README.md)
- [Non-commercial license](LICENSE) and [vendor runtime terms](vendor/LICENSE)

Created by [Sérgio Luciano Jr.](https://sergioluciano.com) · Colab Colibri
