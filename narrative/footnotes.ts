import { prepareFootnotes } from '@ghost/docs'
import type { Story } from './runtime.ts'

// Resolve editorial references before shipping the dependency-free reader.
// Keep a conditional note in the same guarded run as the paragraph it annotates.
export function withNotes(raw: string) {
  const { content, notes } = prepareFootnotes(raw)
  if (!notes.length) return raw
  return (
    content +
    '\n\n---\n\n' +
    notes.map((note) => note.number + '. ' + note.text.replace(/\s*\n\s*/g, ' ')).join('\n')
  )
}

export function readingStory(story: Story): Story {
  return {
    ...story,
    scenes: story.scenes.map((scene) => {
      const blocks: typeof scene.blocks = []
      for (let i = 0; i < scene.blocks.length; ) {
        const { guards } = scene.blocks[i]
        const start = i++
        while (
          i < scene.blocks.length &&
          guards.length === scene.blocks[i].guards.length &&
          guards.every((g, j) => g === scene.blocks[i].guards[j])
        )
          i++
        blocks.push({
          guards,
          text: withNotes(
            scene.blocks
              .slice(start, i)
              .map((b) => b.text)
              .join('\n'),
          ),
        })
      }
      return {
        ...scene,
        blocks,
        choices: scene.choices.map((c) => (c.note ? { ...c, note: withNotes(c.note) } : c)),
      }
    }),
  }
}
