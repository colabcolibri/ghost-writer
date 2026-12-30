import { storyIndex, proposalStatus } from './narrative-context.ts'
import { chapterExcerpt, chapterRevision } from './chapter-revision.ts'
import { compile, explore, sections, type Story } from '../../narrative/index.ts'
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

export async function narrativeBrief(dir: string, focus?: string) {
  const [file, pending] = await Promise.all([readNarrative(dir), proposalFor(dir)])
  const base = {
    revision: file.revision,
    pending: !!pending,
    proposal: proposalStatus(file, pending),
    sourceChars: file.source.length,
  }
  if (!file.source.trim()) return { ...base, empty: true }
  try {
    const story = compile(file.source)
    return { ...base, ...describeStory(story), index: storyIndex(story, focus) }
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
  const { content, nextOffset } = chapterExcerpt(text, offset, limit)
  return {
    revision: file.revision,
    passageId,
    line,
    source: content,
    offset,
    total: text.length,
    nextOffset,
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

export function validateNarrativeEdit(file: Manuscript, input: Parameters<typeof candidate>[1]) {
  const source = candidate(file, input)
  const story = compile(source)
  const report = explore(story, 3000)
  const tests = new Set(story.scenarios.map((s) => s.id))
  const removedTests = Array.from(
    file.source.matchAll(/^\s*@test\s+([^|\s]+)/gm),
    (m) => m[1],
  ).filter((id) => !tests.has(id))
  const retained = new Set(story.scenes.map((s) => s.id))
  const removedScenes = sections(file.source)
    .filter((s) => !retained.has(s.id))
    .map((s) => s.id)
  return {
    source,
    result: {
      revision: file.revision,
      candidateRevision: chapterRevision(source),
      removedTests: removedTests.slice(0, 40),
      removedScenes: removedScenes.slice(0, 40),
      removedSceneCount: removedScenes.length,
      story: describeStory(story),
      issues: report.issues.slice(0, 10),
      issueCount: report.issues.length,
      truncated: report.truncated,
      unseen: report.unseen.slice(0, 20),
      failed: report.scenarios.filter((s) => !s.ok).map((s) => s.id),
      tests: report.scenarios,
    },
  }
}
