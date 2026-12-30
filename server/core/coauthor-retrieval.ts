import { readAppConfig } from './config-store.ts'
import {
  DEFAULT_VECTOR_MODEL_PRESET,
  type VectorModelPresetId,
  BrainFtsIndex,
  SemanticPassages,
  TransformersEmbeddingProvider,
  isVectorModelCached,
  sha256,
  withWriteLock,
  type BrainIndexDocument,
  type BrainSearchHit,
} from '@ghost/engine'
import type { Evidence, Retrieval } from '../../src/lib/context-evidence.ts'
import { collectSources, type Source } from './retrieval-sources.ts'
import type { ChatMessage } from '../../src/lib/conversation-events.ts'

const filler = new Set(
  'uma uns das dos que como esta isso essa esse para pelo pela voce quero pode preciso onde qual quais quando sobre aqui agora entao livro capitulo cena texto trecho revise revisar ver veja procure busque escreva continuar continue siga proxima parte the and for with this that what where chapter book scene please write review'.split(
    ' ',
  ),
)
export function queryTerms(text: string) {
  return [
    ...new Set(
      (
        text
          .normalize('NFC')
          .toLowerCase()
          .match(/[\p{L}\p{N}]{3,}/gu) ?? []
      ).filter((t) => !filler.has(t.normalize('NFD').replace(/\p{M}/gu, ''))),
    ),
  ].slice(0, 10)
}
async function cachedPreset() {
  if (process.env.GW_AUTO_SEMANTIC === '0') return
  const { vectorModelPreset } = await readAppConfig(process.env.GW_DATA_DIR || process.cwd())
  for (const id of new Set<VectorModelPresetId>([
    vectorModelPreset ?? DEFAULT_VECTOR_MODEL_PRESET,
    'multilingual-e5-small',
    'multilingual-e5-base',
  ])) {
    if (await isVectorModelCached(id)) return id
  }
}
class BookIndex {
  fts = new BrainFtsIndex()
  semantic: SemanticPassages
  constructor(preset?: VectorModelPresetId) {
    this.semantic = new SemanticPassages(async () =>
      preset ? new TransformersEmbeddingProvider(preset, true) : undefined,
    )
  }
  truncated = new Set<string>()
  versions = new Map<string, string>()
  async update(sources: Source[]) {
    const truncated = new Set<string>()
    const docs: BrainIndexDocument[] = [],
      keep = new Set<string>(),
      next = new Map<string, string>()
    let partial = false
    for (const s of sources) {
      const hash = sha256(JSON.stringify([s.title, s.scope, s.version]))
      if (this.versions.get(s.id) === hash) {
        if (this.truncated.has(s.id)) truncated.add(s.id)
        keep.add(s.id)
        next.set(s.id, hash)
        continue
      }
      try {
        const body = await s.read()
        if (s.truncated) truncated.add(s.id)
        if (!body.trim()) continue
        docs.push({ id: s.id, kind: 'knowledge', scope: s.scope, title: s.title, body })
        next.set(s.id, hash)
      } catch {
        partial = true
      }
    }
    this.fts.syncAll(docs, keep)
    this.semantic.sync(docs, keep)
    this.versions = next
    this.truncated = truncated
    return partial || truncated.size > 0
  }
}
const indexes = new Map<string, BookIndex>()
function indexFor(key: string, preset?: VectorModelPresetId) {
  const index = indexes.get(key) ?? new BookIndex(preset)
  indexes.delete(key)
  indexes.set(key, index)
  if (indexes.size > 4) {
    const oldest = indexes.keys().next().value!
    indexes.get(oldest)?.fts.close()
    indexes.delete(oldest)
  }
  return index
}

function authorText(text: string) {
  return text.split(
    /\n\n(?:Read these references in the saved book|Consulte estas referências no livro salvo)\./,
    1,
  )[0]
}
type Args = Parameters<typeof collectSources>
export async function retrieve(
  args: Args,
  question: string,
  history: ChatMessage[] = [],
  selected: string[] = [],
  focus?: string,
): Promise<Retrieval> {
  if (!Array.isArray(selected)) selected = []
  const words = queryTerms(authorText(question))
  const prior = history.filter(
    (m) => m.role === 'user' && !m.legacyContext && !m.error && !m.recovery && !m.contextPaused,
  )
  if (
    words.length < 3 &&
    /\b(isso|dessa|dele|continue|siga|prossiga|anterior|that|next)\b/i.test(question)
  ) {
    const hint = prior
      .slice()
      .reverse()
      .find((m) => queryTerms(authorText(m.content)).length)
    if (hint)
      words.push(
        ...queryTerms(authorText(hint.content))
          .filter((w) => !words.includes(w))
          .slice(0, 4),
      )
  }
  const items: Evidence[] = []
  if (!words.length && !selected.length) return { status: 'ready', terms: words, items }
  try {
    const preset = await cachedPreset()
    const key = JSON.stringify([args[0], args[1], args[2].bookDir, args[4], preset])
    // Serialize snapshot updates and LRU eviction. No persistent database of private excerpts.
    return await withWriteLock('writer:retrieval', async (): Promise<Retrieval> => {
      const snapshot = await collectSources(...args)
      const index = indexFor(key, preset)
      let partial = await index.update(snapshot.sources)
      const byId = new Map(snapshot.sources.map((s) => [s.id, s]))
      const add = (s: Source, method: Evidence['method'], snippet: string) => {
        if (!snippet.trim() || items.length >= 6 || items.some((i) => i.id === s.id)) return
        items.push({
          id: s.id,
          title: s.title.slice(0, 120),
          scope: s.scope,
          kind: s.kind,
          method,
          snippet: snippet.slice(0, 480),
        })
      }
      for (const id of selected.slice(0, 4)) {
        const source = byId.get((args[4] ? 'scene:' : 'chapter:') + id)
        if (!source) {
          partial = true
          continue
        }
        try {
          add(source, 'selected', await source.read())
        } catch {
          partial = true
        }
      }
      if (selected.length > 4) partial = true
      const literal = index.fts.search(words.join(' '), { limit: 18 })
      const priority = (h: BrainSearchHit) =>
        Number(h.id === (args[4] ? 'scene:' : 'chapter:') + focus) * 2 +
        Number(h.id.startsWith('character:') || h.id.startsWith('concept:'))
      literal.sort((a, b) => priority(b) - priority(a))
      const matches = literal.length ? literal : preset ? await index.semantic.search(words) : []
      for (const hit of matches) {
        const source = byId.get(hit.id)
        if (source) add(source, literal.length ? 'literal' : 'semantic', hit.snippet)
        if (items.length >= 5) break
      }
      // Previous author statements are hints, never canon or new instructions.
      if (words.length && prior.length) {
        const memory = new BrainFtsIndex()
        try {
          memory.syncAll(
            prior.map((m) => ({
              id: m.id,
              kind: 'memory',
              scope: 'conversation',
              title: '',
              body: authorText(m.content),
            })),
          )
          for (const hit of memory.search(words.join(' '), { limit: 2 })) {
            items.push({
              kind: 'author',
              scope: 'conversation',
              method: 'literal',
              title: prior.find((m) => m.id === hit.id)?.content.slice(0, 70) ?? hit.id,
              id: 'author:' + hit.id,
              snippet: hit.snippet.slice(0, 320),
            })
            if (items.length >= 6) break
          }
        } finally {
          memory.close()
        }
      }
      return {
        status: partial || snapshot.partial() ? 'partial' : 'ready',
        terms: words,
        items,
        ...(preset ? { model: preset } : {}),
      }
    })
  } catch {
    return { status: 'unavailable', terms: words, items: [] }
  }
}
