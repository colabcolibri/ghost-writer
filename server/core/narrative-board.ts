import { commitEdit } from './editorial-git.ts'
import path from 'node:path'
import { withWriteLock } from '@ghost/engine'
import { z } from 'zod'
import { chapterRevision } from './chapter-revision.ts'
import { readText, writeText } from './narrative-history.ts'
import { readNarrative } from './narrative.ts'
import { compile, sceneContent, stages, type Board, type Story } from '../../narrative/index.ts'

const key = z.string().regex(/^[A-Za-z][\w.-]*$/)
const revision = z.string().regex(/^[0-9a-f]{64}$/)
const fields = { stage: z.enum(stages), note: z.string().max(4000) }
const record = z.object({ ...fields, updatedAt: z.string(), fingerprint: revision })
const schema = z.record(key, record)
export const reviewMutation = z.object({ ...fields, id: key, revision, version: revision }).strict()
const location = (dir: string) => path.join(dir, 'narrative.review.json')

function fingerprints(story: Story) {
  const { initial, locals, events, goals, expectations, scenes } = story
  const rules = chapterRevision(
    JSON.stringify({
      initial,
      locals,
      events,
      goals,
      expectations: expectations.map(({ line: _, ...e }) => e),
      start: scenes[0].id,
    }),
  )
  return new Map(scenes.map((scene) => [scene.id, chapterRevision(rules + sceneContent(scene))]))
}
async function load(dir: string) {
  const raw = await readText(location(dir)).catch((e) => {
    if (e.code === 'ENOENT') return '{}'
    throw e
  })
  return { version: chapterRevision(raw), items: schema.parse(JSON.parse(raw)) }
}
function render(data: Awaited<ReturnType<typeof load>>, hashes: Map<string, string>): Board {
  return {
    version: data.version,
    items: Object.fromEntries(
      Object.entries(data.items).map(([id, { fingerprint, ...info }]) => [
        id,
        { ...info, stale: fingerprint !== hashes.get(id) },
      ]),
    ),
  }
}
export async function reviewBoard(dir: string, story: Story) {
  return render(await load(dir), fingerprints(story))
}
export async function updateReview(dir: string, root: string, body: unknown) {
  return withWriteLock('book:' + root, async () => {
    const input = reviewMutation.parse(body)
    const board = await updateReviewLocked(dir, input)
    if (!board) return null
    return {
      ...board,
      ...(await commitEdit({ bookDir: dir, gitRoot: root }, 'Revisão de cena · ' + input.id, [
        'narrative.review.json',
      ])),
    }
  })
}

// MCP snapshots and Writer API updates use the same lock and optimistic checks.
async function updateReviewLocked(dir: string, input: z.infer<typeof reviewMutation>) {
  const file = await readNarrative(dir)
  const data = await load(dir)
  if (file.revision !== input.revision || data.version !== input.version) return null
  const hashes = fingerprints(compile(file.source))
  const fingerprint = hashes.get(input.id)
  if (!fingerprint) throw Error('Passagem inexistente')
  data.items[input.id] = {
    stage: input.stage,
    note: input.note,
    updatedAt: new Date().toISOString(),
    fingerprint,
  }
  const text = JSON.stringify(data.items, null, 2)
  await writeText(location(dir), text)
  return render({ ...data, version: chapterRevision(text) }, hashes)
}
