# Ghost Writer as a local application

[Guia em português](estudio-local.md) · Installation, rollback, crash recovery, coauthor suggestions and compact MCP.

## Run and distribute

Install the locked dependencies, run `pnpm test`, then `pnpm build` and `pnpm start:prod`. Open the library at [127.0.0.1:6010](http://127.0.0.1:6010). Keep the API on loopback. The frontend and the API run together. Copying dist alone cannot provide editing, MCP or history.

| Output | Command | Purpose |
| --- | --- | --- |
| dist | `pnpm build` | Local studio with the two brand assets. The build checks for accidental inclusion of manuscripts and static catalog files. |
| dist-reader | `pnpm build:reader` | Reader shell. Edition export supplies the selected content. |
| dist-showcase | `pnpm build:showcase` | Static portal, chapter reader and the [selected gamebook](../src/lib/showcase-gamebook.ts) in HTML and numbered PDF. This command regenerates public/published. |

A push to main runs the Pages workflow for the showcase. Review the [chapter allowlist](../scripts/publish-stories.mjs) and changes to both samples before merging. The gamebook comes from a single file in `examples/` and stays outside the chapter catalog. A local API outage should show an error with retry. Never substitute sample books for a failed local request.

## Author workflow

- Check the active folder under Studio settings. GW_BOOKS_DIR takes precedence over the configured path, then the project books directory. Changing the folder selects another library. It does not move manuscripts. Close other editing tabs before switching.
- Books use Markdown chapters plus JSON metadata. Collections keep tomes under their own directory. Creation reserves a fresh directory, adding a suffix on a name collision. Existing books retain their original author and contents.
- The sidebar filters shelves. Search matches titles, subtitles, authors and collections without requiring accents. Reordering uses original tome order and is disabled during search. The book menu contains grouping, detaching and deletion.
- The editor records the last chapter ID in browser storage by book ID. A deep link takes precedence. The normal writing path works without a configured model. Agents, remote providers, updates and model downloads can require network access. Review provider permissions before sharing manuscripts.
- Save important milestones in History and back up the entire library separately, including hidden version history. Moving a book to trash retains the original directory. Restored copies omit the original Git history. Local storage does not provide an off-device backup.

## Consistency rules

The [studio hook](../src/hooks/use-book-studio.ts) sends drafts to a [single queue](../src/lib/save-queue.ts). It batches changes to the same chapter for 700 ms with a five-second maximum wait before enqueueing. Blur, explicit save, visibility changes and navigation flush pending writes. The queue retains failed work in memory and exposes retry. A best-effort browser journal offers unsaved chapter drafts on reopening. Browser storage limits and lost profiles can still cause data loss.

[Chapter writes](../server/core/chapter-write.ts) share a process-local lock with MCP snapshots. The studio compares the last known content revision with disk. A stale write returns HTTP 409 with current text. Review both versions before saving. Closing the comparison keeps the draft pending. Retry opens the comparison again if the conflict persists. A repeated request for identical text is safe.

The revision check currently covers chapter text. Other metadata, independent API processes, external editors and older clients without a revision do not have the same guarantee. The lock cannot coordinate separate processes.

## Agent contract

A scoped run resolves its book or collection before starting. Missing books and invalid scopes must fail without falling back to library-wide access. Collection members share a scope. Unsigned HTTP clients see public guides only. Configure external clients per workspace with `node server/mcp-server.ts --stdio --book <id>` or run the same command without `--stdio` and use the private URL it prints. The URL expires on restart. This boundary governs Writer MCP, not independent filesystem or network access.

Read long chapters with `gw_get_chapter` and arguments such as `{"bookId":"novel","chapterId":"cap-01","offset":0,"limit":6000}`. Continue with nextOffset until null. Offsets count JavaScript string units. The returned revision and word count cover the complete chapter. For compatibility, omitting both range arguments returns the whole text.

For a small change, call `gw_mutate_chapter` using action replace, the exact search and replacement strings and expectedRevision from the read. Re-read on conflict. Never use a partial response as the contents of a full save. This reduces model input, while the filesystem still reads the complete file. The Writer uses its own vendored engine and native tools. Signed studio sessions also support bounded read plans through `gw_execute`. For dependent reads, pass `code` containing a JS function body with synchronous `read(name, args)` and return a small JSON value. Optional initial `reads` are available as `data`. Only composable read-only tools are available. Both modes share the six-call limit, scoped authorization, deduplication and 256k intermediate / 8k result character limits. The local QuickJS worker is independent of vendor-native tool execution. See [the example and limits](estudio-local.md#leituras-programáticas-no-mcp). Use gw_propose_edit to request author approval.

## Remaining release work

1. Verify recovery, installation and manual library selection on clean machines across operating systems.
2. Keep splitting App, library forms, agent drawer and API handlers. Preserve separate queue, projection, UI and persistence responsibilities.
3. Benchmark paid model use on long manuscripts. Compare continuity, footnotes and citations across providers and context modes.
4. Exercise export fidelity, keyboard navigation, screen readers and offline operation across platforms. Track legacy UI findings separately.

## Editorial triage

From **Review → Editorial review**, use Compare versions on a chapter row to compare snapshots, two chapters or volumes to inspect their transition, or leave the page unselected for prioritization. **Suggest priority** sends a bounded evidence packet to the selected decision provider only on request. The packet may include titles, metrics, issues, intentional choices, facts and two selected excerpts. The 4,000-character ceiling excludes the questions and model instructions. **Prepare in Coauthor** creates a draft for review. The normal chat does not call the decision planner.

Configure **Coauthor → Connect → Editorial triage**. The decision role is shared by apps using the same Ghost profile. Automatic mode can use a native decision profile or a generative model. Check the displayed source and usage. A local suggestion indicates that no model recommendation was accepted. Automated tests use simulated responses and temporary workspaces.

For scope rules, bounded retrieval, specialist delivery and recovery, see the [studio guide](estudio-local.md).

## One Coauthor

Use **Organize → Guidelines** for book-wide editorial direction. In the floating Coauthor, **Customize** manages local writing preferences and skills. Library preferences apply across books. Collection, book, part and chapter notes refine those preferences. Clear a note and save to remove it. Only save lasting preferences after reviewing proposed wording. The current provider receives relevant context when enabled.

Skills are selected locally from names, descriptions and writing cues. Select a skill for one message with **Use in chat** or remove the chip to return to automatic matching. Longer instructions are available through `gw_read_skill`. **Work** tracks optional independent background tasks. The Coauthor brings the results together. **Proposals** lets you review changes and optionally keep a choice as a preference. Back up the library including `.skills` and `.coauthor`.

The review report includes `repeatedParagraphs` across chapters or volumes. These are bounded normalized matches, not a judgment about authorial intent. See the [implementation limits](estudio-local.md#coautor-diretrizes-e-preferências).

### Research

Organize → Knowledge separates materials, research and sources. Crossref receives only the typed search on explicit request. Metadata and links require author review. The bibliography exports checked references from active research. Book and collection copies are independent local pesquisas.json files. Archiving excludes records from retrieval and export.

With book context on, Coauthor can use MCP to save findings. Chat can capture completed visible searches or direct research requests as a fallback, up to 6,000 characters and 20 links. “Do not save” skips automatic chat capture. Hidden provider activity is unavailable. Use the bookmark to save manually. Scroll up to pause tracking, then jump to the bottom to resume.
