import { resolveBookPaperColor } from '@/lib/book-layout'
import { cn } from '@ghost/ui/base'
import type { BookCatalogData, BookLayoutConfig } from '@/types/book'

export interface ResolvedCatalogFields {
  authorInverted: string
  cutter: string
  title: string
  subtitle: string
  authorDisplay: string
  contributors: string
  edition: string
  city: string
  publisher: string
  year: string
  physicalDesc: string
  isbn: string
  subjects: string
  cdd: string
  cdu: string
  librarian: string
  copyrightNote: string
}

function invertAuthorName(rawAuthor?: string): string {
  const clean = (rawAuthor || '').trim()
  if (!clean) return 'Autor, Nome'
  if (clean.includes(',')) return clean
  const parts = clean.split(/\s+/)
  if (parts.length === 1) return clean
  const last = parts[parts.length - 1]
  const rest = parts.slice(0, -1).join(' ')
  return `${last}, ${rest}`
}

export function resolveCatalogFields(meta: {
  title: string
  subtitle?: string
  author: string
  catalogData?: BookCatalogData
}): ResolvedCatalogFields {
  const data: BookCatalogData = meta.catalogData || {}
  const currentYear = String(new Date().getFullYear())
  return {
    authorInverted: data.authorInverted?.trim() || invertAuthorName(meta.author),
    cutter: data.cutter?.trim() || '',
    title: data.title?.trim() || meta.title || 'Título do Livro',
    subtitle: data.subtitle?.trim() ?? meta.subtitle ?? '',
    authorDisplay: data.authorDisplay?.trim() || meta.author || '',
    contributors: data.contributors?.trim() || '',
    edition: data.edition?.trim() || '1. ed.',
    city: data.city?.trim() || 'São Paulo',
    publisher: data.publisher?.trim() || 'Edição do Autor',
    year: data.year?.trim() || currentYear,
    physicalDesc: data.physicalDesc?.trim() || '14,8 × 21 cm',
    isbn: data.isbn?.trim() || '',
    subjects: data.subjects?.trim() || '1. Literatura. I. Título.',
    cdd: data.cdd?.trim() || '',
    cdu: data.cdu?.trim() || '',
    librarian: data.librarian?.trim() || '',
    copyrightNote:
      data.copyrightNote?.trim() ||
      `© ${data.year?.trim() || currentYear} ${data.authorDisplay?.trim() || meta.author || 'Autor'}.\nTodos os direitos reservados.`,
  }
}

interface CatalogCardBoxProps {
  fields: ResolvedCatalogFields
  compact?: boolean
  className?: string
}

/**
 * Standard Brazilian CIP (Ficha Catalográfica) box following ABNT / CBL layout.
 */
export function CatalogCardBox({ fields, compact = false, className }: CatalogCardBoxProps) {
  const titlePart = fields.subtitle ? `${fields.title} : ${fields.subtitle}` : fields.title
  const respParts = [fields.authorDisplay, fields.contributors].filter(Boolean).join(' ; ')
  const pubParts = [fields.city, fields.publisher, fields.year].filter(Boolean)
  const pubLine =
    pubParts.length >= 2
      ? `${fields.city ? `${fields.city} : ` : ''}${fields.publisher}${fields.year ? `, ${fields.year}` : ''}.`
      : pubParts.join(', ')

  return (
    <div
      className={cn(
        'border-paper-foreground/75 text-paper-foreground mx-auto w-full max-w-[11.5cm] border font-sans leading-snug',
        compact ? 'p-3 type-folio-large' : 'px-3.5 py-3 type-catalog-meta',
        className,
      )}
    >
      <div className="flex gap-3">
        {/* Cutter column */}
        <div className="w-11 shrink-0 font-mono type-catalog tabular-nums">
          {fields.cutter || '—'}
        </div>

        {/* Main CIP body */}
        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <p className="font-medium">{fields.authorInverted}</p>
            <p className="pl-3">
              {titlePart}
              {respParts ? ` / ${respParts}.` : '.'}
              {fields.edition ? ` – ${fields.edition}` : ''}
              {pubLine ? ` – ${pubLine}` : ''}
            </p>
            {fields.physicalDesc && <p className="pl-3">{fields.physicalDesc}.</p>}
          </div>

          {fields.isbn && <p className="pl-3">ISBN {fields.isbn}</p>}

          {fields.subjects && (
            <p className="pl-3 whitespace-pre-line">{fields.subjects}</p>
          )}
        </div>
      </div>

      {(fields.cdd || fields.cdu) && (
        <div className="mt-2.5 flex items-center justify-end gap-3 font-mono type-note tabular-nums">
          {fields.cdd && <span>CDD {fields.cdd}</span>}
          {fields.cdu && <span>CDU {fields.cdu}</span>}
        </div>
      )}
    </div>
  )
}

interface CatalogPageRendererProps {
  bookTitle: string
  bookSubtitle?: string
  bookAuthor: string
  catalogData?: BookCatalogData
  layoutConfig: BookLayoutConfig
  isEn?: boolean
}

export function CatalogPageRenderer({
  bookTitle,
  bookSubtitle,
  bookAuthor,
  catalogData,
  layoutConfig,
  isEn = false,
}: CatalogPageRendererProps) {
  const fields = resolveCatalogFields({
    title: bookTitle,
    subtitle: bookSubtitle,
    author: bookAuthor,
    catalogData,
  })
  const paperColor = resolveBookPaperColor(layoutConfig)

  return (
    <article
      style={{ backgroundColor: paperColor }}
      data-ghost-doc-sheet="true"
      className="book-page editorial-sheet bg-paper dark:!bg-paper text-paper-foreground mx-auto flex h-[21cm] w-[14.8cm] max-w-full flex-col justify-between overflow-hidden rounded-sm border px-[1.8cm] py-[1.7cm]"
    >
      {/* Top: Copyright & Editorial Credits */}
      <div className="text-paper-foreground/80 space-y-2 font-serif type-folio-large leading-relaxed whitespace-pre-line">
        {fields.copyrightNote}
      </div>

      {/* Bottom: CIP Header + Standard Box + Librarian */}
      <div className="space-y-2.5">
        <p className="text-paper-foreground/80 text-center font-sans type-catalog-note font-semibold tracking-wider uppercase">
          {isEn
            ? 'Cataloging-in-Publication (CIP)'
            : 'Dados Internacionais de Catalogação na Publicação (CIP)'}
        </p>

        <CatalogCardBox fields={fields} />

        {fields.librarian && (
          <p className="text-paper-foreground/75 text-center font-sans type-catalog-fine">
            {fields.librarian}
          </p>
        )}
      </div>
    </article>
  )
}
