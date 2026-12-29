<p align="center">
  <img src="public/gw-logo.jpg" alt="Ghost Writer" width="88" />
</p>

<h1 align="center">Ghost Writer</h1>

<p align="center">
  Write a novel, build a branching gamebook, or turn research into a nonfiction book.<br />
  Keep the manuscript, editorial notes and sources together on your computer.
</p>

<p align="center">
  <a href="https://colabcolibri.github.io/ghost-writer/">Read the sample book</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#make-a-gamebook">Gamebooks</a> ·
  <a href="#publish-and-export">Publishing</a> ·
  <a href="#coauthor-and-mcp">Coauthor and MCP</a>
</p>

**Em português** · [Instalar e usar o estúdio](docs/estudio-local.md) · [Criar um livro-jogo](docs/ficcao-interativa.md) · [Compartilhar fontes entre volumes](docs/conhecimento-da-colecao.md)

Ghost Writer is a local writing studio with a browser interface. A linear book stores chapters in Markdown. A gamebook stores scenes, choices and rules in a plain-text Ghost Script manuscript. Both formats support fiction and nonfiction, collections, research and editorial review. You can write, play and export without connecting an AI provider.

![A new gamebook in the Portuguese interface with a scene title, a writing area, reader choices and a short guide](docs/images/gamebook-editor.png)

## Quick start

Install [Node.js](https://nodejs.org/) 22.18 or later, [pnpm](https://pnpm.io/) and Git. The repository includes the compiled Ghost runtime packages needed by Writer.

```bash
git clone https://github.com/colabcolibri/ghost-writer.git
cd ghost-writer
pnpm install --frozen-lockfile
pnpm dev
```

Open [the local library](http://127.0.0.1:6010/). The development command starts the interface and the API together. Keep the studio on loopback. GitHub Pages hosts a [read-only showcase](https://colabcolibri.github.io/ghost-writer/) with the bilingual sample *A Arte da Escuta / The Art of Listening*.

**Before writing your own book**, choose a library folder outside this checkout in Settings or set `GW_BOOKS_DIR`. The development default is `books/`. The sample collection under `books/a-arte-da-escuta/` is tracked in this public repository. Changing the library folder selects a different location and leaves existing files in place.

### Install a separate local copy

After installing dependencies, run the following from the checkout. Stop the development server first if it is using port 6010.

```bash
pnpm install:local
node ~/.ghost-writer/writer.mjs
```

The installer prints the launcher path. By default, releases live in `~/.ghost-writer/releases/` and the installed library starts in `~/.ghost-writer/data/books/`. To update, pull the latest code, install the locked dependencies again, rerun `pnpm install:local` and restart the launcher. To switch back to the previous release, run `pnpm rollback:local` and restart. This changes the application version and leaves library data in place.

If you use [Barão Launcher](https://github.com/colabcolibri/barao-launcher), register the printed launcher command or run `pnpm dev` in the checkout. Use `http://127.0.0.1:6010/` as the application URL.

## Choose a manuscript

| Project | Start here | Editorial tools |
| --- | --- | --- |
| Linear book | Create a book and choose **Linear book**. Write chapters in reading order. | Organize parts, track revisions, compare passages, review pacing and prepare translations. |
| Gamebook | Choose **Gamebook**. Start blank, load a playable example or adapt an existing linear book. | Plan the plot, link scenes, explore the story tree, test routes and review individual scenes. |
| Collection | Create a collection in the library or group an existing book. | Share documents, research and references across volumes, including linear books and gamebooks. |

**Format** determines how readers move through the manuscript. **Genre** determines which editorial records you work with. Fiction uses characters, story threads and canon. Nonfiction uses concepts, practices and their coverage. Adapting a linear book creates an independent gamebook and keeps the original manuscript intact.

## Make a gamebook

1. In **Write**, give the opening scene a title and write the text the reader sees. A scene can hold several paragraphs of narrative and dialogue.
2. Select **Add choice**. Enter the action, such as *Open the letter*, and create a destination called *The secret*. You can also link to an existing scene.
3. Write the consequence, return to the opening scene and add a second choice. A scene with no choices ends that path.
4. Use **Map** to inspect connections and **Play** to try each route. In **Audit**, investigate unreachable scenes, missed milestones and failed tests. In **Review**, leave notes and approve scenes.
5. Save the manuscript. Open **Publish** to preview a digital edition or check print compatibility.

You can also begin in **Plot**. Write the premise and define milestones. If the reader can learn a secret in either the kitchen or the garden, select both scenes for one milestone. The audit can then show a route that reaches an ending without visiting either scene.

![Plot planner showing a required discovery and a route that misses it](docs/images/gamebook-plot.png)

### Try Ghost Script

The visual editor and the code editor work on the same manuscript. In a blank gamebook, open **More tools → Show script**, paste this example and choose **Play**.

```text
@lang en
@plot Someone has been answering letters addressed to an empty house.

:: porch | The envelope
The envelope is still warm. On the back, in your own handwriting, is tomorrow's date.
+ Open it -> letter
+ Slip it under the door -> door

:: letter | A familiar hand
The first line reads, “This time, please wait for me.”
@finish

:: door | A reply
A second envelope slides back. This one is addressed to your daughter.
@finish
```

For a longer example, [A frequência das águas](examples/a-frequencia-das-aguas.ghost) follows a radio presenter through four endings. [Os nomes do mar](examples/os-nomes-do-mar.ghost) exercises 100 passages. The [gamebook guide](docs/ficcao-interativa.md) covers variables, inventory, conditional prose, calls and returns, dice, replay tests and print limits.

## Research and collections

Open **Knowledge** on a collection to add material before creating its first volume. From a book, open **Organize → Knowledge** or use the book menu. Choose **This book** or **Collection** when adding a file or a reference.

- **Materials** holds notes, Word documents, PDFs and text or data files. Moving a file to a collection preserves its relative path. A name conflict stops the move.
- **Research** keeps questions, findings, sources and gaps together. Crossref receives the query you submit. Review the results before citing them.
- **Sources** lets you add bibliographic references and export a deduplicated bibliography of checked sources. Moving a research record shares all its sources and preserves the original chapter links.

Shared edits affect every volume. See [collection knowledge](docs/conhecimento-da-colecao.md) for scope, conflicts and what happens when a book leaves a collection.

## Publish and export

| Edition | Output |
| --- | --- |
| Linear book | Paginated A5 PDF or a web reader package with a Node server, assets and optional access code. |
| Digital gamebook | Offline HTML, a static website ZIP or a Node reader package. Readers can save progress, revisit decisions and transfer a saved game as JSON. |
| Printed gamebook | A5 PDF with numbered sections, linked choices and page references. Keep manuscript order or shuffle sections with a repeatable seed. Continuous layout lets sections share a page. |

The print engine can expand finite story states into numbered sections. Dice rolls require the manual tracking proof or a digital edition. Automatic print expansion stops at 3,000 sections or 30,000 transitions. A partial audit does not establish that every route works. Check the generated PDF and test the important paths before release.

Export creates local files. The offline gamebook contains the playable story, including alternative paths. Keep unreleased editions private.

## Coauthor and MCP

Use **Coauthor** to connect a configured Claude, Codex, Gemini or Antigravity CLI. Review which book context and attachments you are sending to the provider. You can set editorial preferences, choose skills, request a review or inspect proposed edits.

The [gamebook skill](skills/gamebook/SKILL.md) and [authoring manual](skills/gamebook/references/manual.md) describe how the agent reads the saved story, checks routes and proposes changes. Review a proposal as a draft before saving it.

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

## Development and recovery

| Command | Purpose |
| --- | --- |
| `pnpm test` | Run the automated tests, including story compilation, scoped MCP, editorial review and export. |
| `pnpm check` | Check UI conventions and TypeScript projects. |
| `pnpm build` | Build and verify the local studio in `dist/`. |
| `pnpm build:reader` | Build the linear web reader in `dist-reader/`. |
| `pnpm start:prod` | Serve the built studio and API locally. |
| `pnpm build:showcase` | Regenerate `public/published/` and build the static sample site in `dist-showcase/`. |

The [Pages workflow](.github/workflows/deploy.yml) runs on pushes to `main`. Review the [publication allowlist](scripts/publish-stories.mjs) before pushing sample content. The chapter showcase skips interactive volumes. Export gamebooks through their own publishing panel.

Back up the entire library, including hidden history folders. Browser drafts can help recover unsaved edits on the same device, profile and port. Use **More tools → Saved versions** to compare earlier gamebook manuscripts and restore one as a draft.

- [Local studio, backups and distribution](docs/local-studio.md)
- [Ghost Script engine](narrative/index.ts) and [visual editor](src/modules/narrative/Studio.tsx)
- [Print fonts and attribution](server/fonts/README.md)
- [Project license](LICENSE) and [vendor runtime terms](vendor/LICENSE)

Created by [Sérgio Luciano Jr.](https://sergioluciano.com) · Colab Colibri
