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
