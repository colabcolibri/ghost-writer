import type { LibraryTarget } from './library-location.ts'
import { z } from 'zod'
import { writeResearch } from './research.ts'

const work = z.object({
  DOI: z
    .string()
    .regex(/^10\.\d{4,9}\/\S+$/i)
    .max(250),
  title: z.array(z.string()).min(1),
  author: z
    .array(
      z.object({
        family: z.string().optional(),
        given: z.string().optional(),
        name: z.string().optional(),
      }),
    )
    .optional(),
  issued: z.object({ 'date-parts': z.array(z.array(z.number().nullable())) }).optional(),
})

export async function lookupReferences(
  root: string,
  bookId: LibraryTarget,
  query: string,
  request = fetch,
  scope?: 'book' | 'collection',
) {
  const question = z.string().trim().min(3).max(250).parse(query)
  const url = new URL('https://api.crossref.org/works')
  url.searchParams.set('query.bibliographic', question)
  url.searchParams.set('rows', '6')
  url.searchParams.set('select', 'DOI,title,author,issued')
  const response = await request(url, {
    signal: AbortSignal.timeout(12000),
    redirect: 'error',
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) throw Error('Crossref unavailable (' + response.status + ')')
  const payload = z
    .object({ message: z.object({ items: z.array(z.unknown()) }) })
    .parse(await response.json())
  const seen = new Set<string>()
  const sources = payload.message.items.slice(0, 6).flatMap((raw) => {
    const result = work.safeParse(raw)
    if (!result.success) return []
    const { DOI, title, author, issued } = result.data
    const doi = DOI.toLowerCase()
    const label = title[0].trim().slice(0, 500)
    if (!label || seen.has(doi)) return []
    seen.add(doi)
    const year = issued?.['date-parts'][0]?.[0]
    const authors = author
      ?.map((a) => a.name || [a.given, a.family].filter(Boolean).join(' '))
      .filter(Boolean)
      .join(', ')
      .slice(0, 500)
    return [
      {
        doi,
        title: label,
        author: authors || undefined,
        year: year && year >= 1000 && year <= 9999 ? String(year) : undefined,
      },
    ]
  })
  if (!sources.length) throw Error('Nenhuma referência encontrada no Crossref.')
  return writeResearch(root, bookId, {
    action: 'save',
    origin: 'crossref',
    input: { scope, question, sources, summary: 'Crossref · ' + sources.length + ' DOI' },
  })
}
