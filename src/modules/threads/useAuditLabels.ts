import { createContext, useContext } from 'react'
import { useI18n } from '@/i18n'
import {
  getAuditPasses,
  getAuditPassLabel,
  WRITING_REVIEW_PASSES,
  type BookKind,
} from '@/lib/evaluation'
import type { CoherenceIssue, CoherenceCategory } from '@/types/book'
export const AuditContext = createContext<{ kind: BookKind; issues: CoherenceIssue[] }>({
  kind: 'fiction',
  issues: [],
})
export function useAuditLabels() {
  const { kind, issues } = useContext(AuditContext)
  const { locale, t } = useI18n()
  const options = new Set<CoherenceCategory>(
    [...getAuditPasses(kind), ...WRITING_REVIEW_PASSES].map((p) => p.id),
  )
  for (const i of issues) options.add(i.category)
  function categoryLabel(id: CoherenceCategory) {
    if (kind === 'fiction') {
      if (id === 'character') return t('threads.catCharacter')
      if (id === 'loose_thread') return t('threads.catLooseThread')
      if (id === 'world_rule') return t('threads.catWorldRule')
    }
    const name = getAuditPassLabel(id, locale, kind)
    return kind === 'nonfiction' &&
      !getAuditPasses(kind).some((p) => p.id === id) &&
      !WRITING_REVIEW_PASSES.some((p) => p.id === id)
      ? name + (locale === 'en' ? ' (legacy)' : ' (anterior)')
      : name
  }
  return { kind, options: [...options], categoryLabel }
}
