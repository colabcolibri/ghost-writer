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
