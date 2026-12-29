import { compile, sections, type Story } from '../../narrative/index.ts'
import { readNarrative, proposalFor } from './narrative.ts'

type Manuscript = Awaited<ReturnType<typeof readNarrative>>
export function describeStory(story: Story) {
  return {
    start: story.scenes[0].id,
    passages: story.scenes.length,
    endings: story.scenes.filter((s) => s.end).length,
    plot: story.plot.slice(0, 4).map((p) => p.slice(0, 300)),
    goals: story.goals.length,
    variables: Object.keys(story.initial).length,
    tests: story.scenarios.length,
  }
}

export async function narrativeBrief(dir: string) {
  const [file, pending] = await Promise.all([readNarrative(dir), proposalFor(dir)])
  const base = { revision: file.revision, pending: !!pending }
  if (!file.source.trim()) return { ...base, empty: true }
  try {
    return { ...base, ...describeStory(compile(file.source)) }
  } catch (error) {
    return { ...base, compileError: String(error).slice(0, 300) }
  }
}

export function readWindow(file: Manuscript, passageId?: string, offset = 0, limit = 6000) {
  let text = file.source,
    line = 1
  if (passageId) {
    const nodes = sections(text).filter((s) => s.id === passageId)
    if (nodes.length !== 1) throw Error('Passagem inexistente ou ambígua: ' + passageId)
    const { start, end } = nodes[0]
    line = start + 1
    text = text
      .split(/\r?\n/)
      .slice(start, end)
      .join(text.includes('\r\n') ? '\r\n' : '\n')
  }
  if (offset > text.length) throw Error('Offset fora do texto.')
  return {
    revision: file.revision,
    passageId,
    line,
    source: text.slice(offset, offset + limit),
    offset,
    total: text.length,
    nextOffset: offset + limit < text.length ? offset + limit : null,
  }
}

type Edit = { find: string; replace: string }
// Resolve every literal on the same saved revision. Replacements never become subsequent matches.
export function candidate(
  file: Manuscript,
  input: { revision: string; source?: string; edits?: Edit[] },
) {
  if (file.revision !== input.revision) throw Error('revision_conflict')
  if ((input.source === undefined) === (input.edits === undefined))
    throw Error('Informe apenas source ou edits.')
  if (input.source !== undefined) return input.source
  const spans = input
    .edits!.map(({ find, replace }) => {
      const start = file.source.indexOf(find)
      if (start < 0 || file.source.indexOf(find, start + 1) !== -1)
        throw Error('Trecho ausente ou ambíguo. Inclua contexto único.')
      return { start, end: start + find.length, replace }
    })
    .sort((a, b) => a.start - b.start)
  let result = '',
    at = 0
  for (const span of spans) {
    if (span.start < at) throw Error('Substituições sobrepostas.')
    result += file.source.slice(at, span.start) + span.replace
    at = span.end
  }
  return result + file.source.slice(at)
}
