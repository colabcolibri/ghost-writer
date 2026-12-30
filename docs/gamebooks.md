# Make a gamebook

[Back to Ghost Writer](../README.md) · [Play the sample](https://colabcolibri.github.io/ghost-writer/published/gamebooks/a-frequencia-das-aguas.html) · [Download the numbered PDF](https://colabcolibri.github.io/ghost-writer/published/gamebooks/a-frequencia-das-aguas.pdf)

Create a book and choose **Gamebook**. Start blank, load an example or adapt a linear book into a separate manuscript.

![A new gamebook in the Portuguese interface with a scene title, a writing area, reader choices and a short guide](images/gamebook-editor.png)

1. In **Write**, give the opening scene a title and write the text the reader sees. A scene can hold several paragraphs of narrative and dialogue.
2. Select **Add choice**. Enter the action, such as *Open the letter*, and create a destination called *The secret*. You can also link to an existing scene.
3. Write the consequence, return to the opening scene and add a second choice. A scene with no choices ends that path.
4. Use **Map** to inspect connections and **Play** to try each route. In **Audit**, investigate unreachable scenes, missed milestones and failed tests. In **Review**, leave notes and approve scenes.
5. Save the manuscript. Open **Publish** to preview a digital edition or check print compatibility.

You can also begin in **Plot**. Write the premise and define milestones. If the reader can learn a secret in either the kitchen or the garden, select both scenes for one milestone. The audit can then show a route that reaches an ending without visiting either scene.

![Plot planner showing a required discovery and a route that misses it](images/gamebook-plot.png)

## Write a scene in Markdown

Use the formatting bar or type Markdown directly. Leave a blank line between blocks. **Preview** shows headings, emphasis, links, lists, tables, quotations, code, callouts and local images. Use `^[A short note]` for a numbered reference. **Play** evaluates the current path. Open **Test tools** for variables, hidden choices and route review.

A **Callout** in the scene appears for everyone who reaches it. An **Arrival note** belongs to a choice. Add it when creating or editing that choice. It appears before the next scene’s prose and disappears on the next move. Notes in **Review** stay private. Try both opening choices in [O banco azul](../examples/o-banco-azul.ghost).

In Ghost Script, add a fourth field such as `+ Wait -> reply | | | "Give the speaker **time** to respond."`. The numbered PDF separates arrivals with distinct notes. It centers inline images and converts tables to text rows.

## Work with the coauthor

Save your draft first. Try asking “Compare the two choices that lead to the kitchen and propose an arrival note for the second one.” The coauthor can replay the routes, inspect each note and check a proposal against the saved manuscript. Open **Check proposals** to review it.

For a direct edit, explicitly ask the coauthor to apply and save the change. The previous text stays in saved versions. You can also ask for a private review note or a local PDF export. Approval and distribution stay with you. See the [MCP guide](../server/mcp/README.md#livro-jogo-e-ghost-script) for the tools.

## Try Ghost Script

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

For a longer example, [A frequência das águas](../examples/a-frequencia-das-aguas.ghost) follows a radio presenter through four endings. [Os nomes do mar](../examples/os-nomes-do-mar.ghost) exercises 100 passages. The [gamebook guide](ficcao-interativa.md) covers variables, inventory, conditional prose, calls and returns, dice, replay tests and print limits.
