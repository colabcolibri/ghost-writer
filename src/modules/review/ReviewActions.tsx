import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { AppSelect, Button } from '@/components'
import { useI18n } from '@/i18n'
import {
  buildWritingReviewPrompt,
  buildFullAuditPrompt,
  buildSpecificAuditPrompt,
  getAuditPasses,
  getAuditPassLabel,
  WRITING_REVIEW_PASSES,
  type AuditPassId,
} from '@/lib/audit-prompts'
import type { BookKind } from '@/types/book'

type Pass = AuditPassId | 'full' | 'writing_full'
interface Props {
  book: {
    bookId: string
    title: string
    collectionId?: string
    bookKind: BookKind
    editorialProfiles?: import('@/lib/evaluation').Profile[]
  }
  collection: boolean
  disabled: boolean
  ask: (prompt: string) => void
}
export function ReviewActions({ book, collection, disabled, ask }: Props) {
  const { t, locale } = useI18n()
  const [selected, setSelected] = useState<Pass>('full')
  const [choose, setChoose] = useState(false)
  const passes: Pass[] = [
    'full',
    'writing_full',
    ...getAuditPasses(book.bookKind)
      .filter((p) => !p.collectionOnly)
      .map((p) => p.id),
    ...WRITING_REVIEW_PASSES.map((p) => p.id),
  ]
  function prepare() {
    if (collection) return ask(buildSpecificAuditPrompt('collection', book, locale))
    if (selected === 'full') return ask(buildFullAuditPrompt(book, locale))
    if (selected === 'writing_full') return ask(buildWritingReviewPrompt(book, locale))
    ask(buildSpecificAuditPrompt(selected, book, locale))
  }
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      {!collection && (
        <Button
          size="sm"
          variant="ghost"
          aria-expanded={choose}
          onClick={() => {
            setChoose(!choose)
            setSelected('full')
          }}
        >
          {choose
            ? locale === 'en'
              ? 'Full review'
              : 'Revisão completa'
            : locale === 'en'
              ? 'Choose focus'
              : 'Escolher foco'}
        </Button>
      )}
      {!collection && choose && (
        <AppSelect
          ariaLabel={t('desk.lens')}
          size="sm"
          className="max-w-full sm:w-56"
          value={selected}
          onValueChange={(value) => setSelected(value as Pass)}
          options={passes.map((value) => ({
            value,
            label: getAuditPassLabel(value, locale, book.bookKind),
          }))}
        />
      )}
      <Button size="sm" disabled={disabled} onClick={prepare}>
        <Sparkles />
        {choose
          ? t('desk.prepare')
          : collection
            ? locale === 'en'
              ? 'Review collection'
              : 'Revisar coleção'
            : locale === 'en'
              ? 'Review book'
              : 'Revisar livro'}
      </Button>
    </div>
  )
}
