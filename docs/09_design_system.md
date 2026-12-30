# Writer studio design system

React, Tailwind and the vendored Ghost UI kit supply the primitives. Compose them in feature components. Do not patch installed packages. Shared colors and typography come from the Writer theme loaded in [index.css](../src/index.css). [Studio styles](../src/studio.css) define the bookshelf, paper and cover treatments. Preserve document and print typography independently of interface density.

| Surface | Components and states |
| --- | --- |
| Library | BookLibraryView orchestrates shelves, loading, retry, collection forms and search. FirstBook gives a single creation action. BookCard keeps destructive commands in a keyboard-accessible menu. |
| Workspace | AppShell separates structure, the manuscript and an optional inspector. The inspector starts collapsed below 1280 px unless explicitly requested. Mobile uses drawers. |
| Writing | ChapterEditorView presents one mode selector. The header opens Coauthor and shows its activity. ChapterConflictDialog compares the on-disk chapter and editable draft. |
| Controls | Use the semantic text-xs token for small interface copy, AppSelect for choices, ScrollArea for panels, CommandMenu for secondary actions and AppConfirmDialog for destructive actions. |

Use the same dark evergreen spine for library and outline, readable paper surfaces in light and dark themes, serif headings, sans-serif controls and tabular progress. Keep titles readable with long words. Never depend on hover to reach actions. Use PT and EN dictionaries. Decorative illustrations must not get focus.

Regression checks include an empty folder, two identically named books, mixed collections, accented search, a chapter in focus mode, agent open and closed, editing during a second write and API failure. Check widths of 390, 1250 and 1440 px, keyboard focus and horizontal overflow. Run `pnpm verify:ui` without resetting the baseline.

## Accessibility baseline for interactive reading

Use WCAG 2.2 AA as the design target. Verify keyboard access, visible focus, semantic headings, annotated controls, 4.5:1 text contrast (3:1 for large text) and touch targets of at least 24 CSS pixels. Respect reduced motion. The studio uses the shared ScrollArea, including one scrollable viewport per manual dialog. Confirm Escape closes the dialog and restores focus. In the exported reader, check the skip link, focus on each new scene title, choice labels, arrival notes and progress recovery at narrow widths. A position indicator describes the current page only. This checklist is a design target and requires manual verification.

## Screen flows for gamebook authors

| Job | Primary surface | Check before leaving |
| --- | --- | --- |
| Write a scene | Writing → Scene text | The opening scene has a title and prose. Preview renders Markdown. |
| Connect paths | Writing → Add choice | Stay to add another branch, or open the destination. Each row shows the action and its target. Notes and rules are optional. |
| Store a decision | World and rules | Check the starting value, then test a choice that changes it. Raw declarations remain accessible. |
| Plan and navigate | Plot and Map | Milestones identify required events. Follow a link and return to the selected scene. |
| Verify the draft | Test scene, Play and Audit | Replay a discovered path. A partial search cannot establish that an unvisited scene is impossible. |
| Review and release | Review and Publish | Save the manuscript before approving a scene. Check the preview and select the intended edition. |

The web studio has one writing surface. The desktop library sidebar hosts the searchable scene outline while writing. Closing the sidebar or switching to a narrow screen restores the inline selector. A collapsed Resources group keeps book tools available below the list. The chapter editor keeps its own sidebar. The stage picker replaces the tab row below 42rem of available content width.

```mermaid
flowchart LR
  Library --> Format{Reading format}
  Format -->|Linear| Chapters
  Format -->|Gamebook| Opening
  Opening --> Writing
  Writing --> Choice{Add choice}
  Choice -->|Stay| Writing
  Choice -->|Open destination| Writing
  Writing --> Test
  Test -->|Edit current scene| Writing
  Writing --> Audit
  Audit -->|Replay ending| Test
  Audit --> Review --> Publish
  Writing --> Plot --> Map --> Writing
```

The opening is editable immediately. While loading, show the manuscript status. If it fails, keep retry available. A script error blocks simulation and exposes the failing line. Empty destinations appear in the outline and audit. Choice creation keeps the form open on an invalid link. A normal edit saves automatically. A recovered copy or proposal requires an explicit save. The scene query parameter points to a saved scene. If it no longer exists, use the opening.

Manual check with an empty gamebook: write an opening and link two new scenes. Use each of the two submit actions once. Leave the second destination blank and locate it in Audit, then write it. Test each destination, save, reload, and confirm the two choices remain in reading order. Also verify a long book with repeated destinations, an unreachable scene, conditional prose and a return.

The scene workspace uses [scoped editor styles](../src/modules/narrative/scene-editor.css). The outline groups consecutive scenes by act in manuscript order. Its progress counts scenes with text, independently of route coverage. Keep the current number and title visible. Collapse the outline into the scene selector on narrow surfaces. Place scene actions beside the test button. Keep incoming links above the title, outgoing choices below the prose, and optional rules inside the choice editor.

Review proposals in a dialog from the manuscript header. Compare individual scenes or inspect the full script for ordering. Acceptance checks proposal identity and saved revision under the book lock. A matching manuscript can close the proposal without a second write. Preserve comparison and download when acceptance is blocked. Require confirmation for rejection.

The gamebook toolbar owns the manuscript save state. The chapter queue indicator is hidden there except on error. Use Guide for contextual navigation, Ask AI for editable prompts, and Versions for saved manuscripts, pending proposals and browser copies. Project history in the book menu covers the broader project. Do not equate an MCP validation with a save.
