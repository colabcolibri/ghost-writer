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
