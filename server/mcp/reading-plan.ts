import { transform, maxOutput } from './code-mode/sandbox.ts'
import { z } from 'zod'
import type { Tool } from '@modelcontextprotocol/sdk/types.js'

export const operation = z
  .object({
    name: z.string().regex(/^gw_[a-z0-9_]+$/),
    args: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()
export type Operation = z.infer<typeof operation>

const sources = new Set([
  'gw_narrative',
  'gw_get_chapter',
  'gw_search_book',
  'gw_get_book_overview',
  'gw_search_knowledge',
  'gw_research',
  'gw_get_threads',
  'gw_editorial_memory',
  'gw_review_overview',
  'gw_get_tags',
  'gw_get_characters',
  'gw_get_concepts',
])
export const composable = (tool: Tool) =>
  sources.has(tool.name) && tool.annotations?.readOnlyHint === true

const maxReads = 6
export const plan = z
  .object({
    reads: z.array(operation).min(1).max(maxReads).optional(),
    code: z.string().trim().min(1).max(4000).optional(),
    recipe: z.enum(['fields', 'continuity', 'outline']).default('fields'),
    select: z.array(z.string().regex(/^\w+$/)).min(1).max(12).optional(),
  })
  .strict()

function project(
  value: Record<string, unknown>,
  recipe: z.infer<typeof plan>['recipe'],
  select?: string[],
) {
  if (recipe === 'fields')
    return select
      ? Object.fromEntries(Object.entries(value).filter(([key]) => select.includes(key)))
      : value
  const { chapter, wordCount, revision, lang, content } = value
  if (typeof content !== 'string' || typeof revision !== 'string')
    throw Error('Esperado um capítulo completo.')
  const base = { chapter, wordCount, revision, lang }
  if (recipe === 'outline') {
    const headings = content.match(/^#{1,6} .+$/gm) ?? []
    return {
      ...base,
      headings: headings.slice(0, 20).map((line) => line.slice(0, 120)),
      totalHeadings: headings.length,
    }
  }
  return content.length <= 800
    ? { ...base, content }
    : { ...base, opening: content.slice(0, 400), ending: content.slice(-400) }
}

export async function executeReads(
  input: z.infer<typeof plan>,
  find: (name: string) => Tool,
  invoke: (call: Operation, signal: AbortSignal) => Promise<Record<string, unknown>>,
  signal: AbortSignal,
) {
  const { reads = [], recipe, select, code } = input
  if (!reads.length && !code) throw Error('Informe reads ou code.')
  if (code && (select || recipe !== 'fields')) throw Error('Com code, filtre o resultado no programa.')
  if (select && recipe !== 'fields') throw Error('Use select apenas com fields.')
  function validate({ name, args }: Operation) {
    if (!composable(find(name))) throw Error('Somente leituras autorizadas podem ser combinadas.')
    if (
      recipe !== 'fields' &&
      (name !== 'gw_get_chapter' || args?.limit !== undefined || args?.offset !== undefined)
    )
      throw Error('Para esta receita, use gw_get_chapter sem paginação.')
  }
  reads.forEach(validate)
  const pending = new Map<string, Promise<unknown>>()
  let inputChars = 0
  let attempts = 0
  function read(call: Operation, requestSignal = signal) {
    requestSignal.throwIfAborted()
    validate(call)
    if (++attempts > maxReads) throw Error('Máximo de seis leituras.')
    const key = JSON.stringify([
      call.name,
      Object.entries(call.args ?? {}).sort(([a], [b]) => a.localeCompare(b)),
    ])
    if (key.length > 12000) throw Error('Consulta extensa demais.')
    const previous = pending.get(key)
    if (previous) return previous
    const next = invoke(call, requestSignal).then((data) => {
      inputChars += JSON.stringify(data).length
      if (inputChars > 256000) throw Error('Use trechos menores ou menos capítulos.')
      return project(data, recipe, select)
    })
    pending.set(key, next)
    return next
  }
  const result = []
  for (let i = 0; i < reads.length; i += 3) {
    const batch = await Promise.allSettled(reads.slice(i, i + 3).map((call) => read(call)))
    for (const item of batch) {
      if (item.status === 'rejected') throw item.reason
      result.push(item.value)
    }
  }
  if (code) {
    const output = await transform(code, result, signal, (raw, stopped) =>
      read(operation.parse(raw), stopped),
    )
    return { result: output, inputChars, operations: pending.size }
  }
  if (JSON.stringify(result).length > maxOutput)
    throw Error('Resultado extenso. Use select, continuidade ou paginação.')
  return { result, inputChars, operations: pending.size }
}
