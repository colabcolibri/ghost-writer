# Ghost Writer as a local application

## Run and distribute

Install the locked dependencies, run `pnpm test`, then `pnpm build` and `pnpm start:prod`. Open the library at [127.0.0.1:6010](http://127.0.0.1:6010). Keep the API on loopback. The frontend and the API run together. Copying dist alone cannot provide editing, MCP or history.

| Output | Command | Purpose |
| --- | --- | --- |
| dist | `pnpm build` | Local studio with the two brand assets. The build checks for accidental inclusion of manuscripts and static catalog files. |
| dist-reader | `pnpm build:reader` | Reader shell. Edition export supplies the selected content. |
| dist-showcase | `pnpm build:showcase` | Static portal and sample from the publication allowlist. This command regenerates public/published. |

A push to main runs the Pages workflow for the showcase. Review the allowlist and changes to the sample before merging. A local API outage should show an error with retry. Never substitute sample books for a failed local request.

## Author workflow

- Check the active folder under Studio settings. GW_BOOKS_DIR takes precedence over the configured path, then the project books directory. Changing the folder selects another library. It does not move manuscripts. Close other editing tabs before switching.
- Books use Markdown chapters plus JSON metadata. Collections keep tomes under their own directory. Creation reserves a fresh directory, adding a suffix on a name collision. Existing books retain their original author and contents.
- The sidebar filters shelves. Search matches titles, subtitles, authors and collections without requiring accents. Reordering uses original tome order and is disabled during search. The book menu contains grouping, detaching and deletion.
- The editor records the last chapter ID in browser storage by book ID. A deep link takes precedence. The normal writing path works without a configured model. Agents, remote providers, updates and model downloads can require network access. Review provider permissions before sharing manuscripts.
- Save important milestones in History and back up the entire library separately, including hidden version history. Deleting a book can remove its history. Local storage does not provide an off-device backup.

## Consistency rules

The [studio hook](../src/hooks/use-book-studio.ts) sends drafts to a [single queue](../src/lib/save-queue.ts). It batches changes to the same chapter for 700 ms with a five-second maximum wait before enqueueing. Blur, explicit save, visibility changes and navigation flush pending writes. The queue retains failed work in memory and exposes retry. If a browser or OS quits abruptly, unsaved edits can still be lost.

[Chapter writes](../server/core/chapter-write.ts) share a process-local lock with MCP snapshots. The studio compares the last known content revision with disk. A stale write returns HTTP 409 with current text. Review both versions before saving. Closing the comparison keeps the draft pending. Retry opens the comparison again if the conflict persists. A repeated request for identical text is safe.

The revision check currently covers chapter text. Other metadata, independent API processes, external editors and older clients without a revision do not have the same guarantee. The lock cannot coordinate separate processes.

## Agent contract

A scoped run resolves its book or collection before starting. Missing books and invalid scopes must fail without falling back to library-wide access. Collection members share a scope. An intentionally unscoped external client still has library-level access. Treat that configuration as privileged.

Read long chapters with `gw_get_chapter` and arguments such as `{"bookId":"novel","chapterId":"cap-01","offset":0,"limit":6000}`. Continue with nextOffset until null. Offsets count JavaScript string units. The returned revision and word count cover the complete chapter. For compatibility, omitting both range arguments returns the whole text.

For a small change, call `gw_mutate_chapter` using action replace, the exact search and replacement strings and expectedRevision from the read. Re-read on conflict. Never use a partial response as the contents of a full save. This reduces model input, while the filesystem still reads the complete file. The Writer uses its own vendored engine and native tools. Analyst Code Mode is not enabled here.

## Remaining release work

1. Recover drafts after a crash, provide trash and restore for books, and test restore from a backup on a clean machine.
2. Test an installer with a per-user data directory outside the installation, a reversible migration and updates that leave manuscripts intact.
3. Split remaining orchestration in App, library forms, agent drawer and API handler. Keep the queue, library projection, UI components and server persistence independent.
4. Benchmark long manuscripts, scope-restricted discovery, provider costs and coordinated editing before adopting a compact MCP catalog. Include quality checks for narrative continuity, footnotes and citations.
5. Exercise the public reader, export fidelity, keyboard navigation, screen readers and offline operation across supported platforms. Track legacy UI audit findings separately from new regressions.
