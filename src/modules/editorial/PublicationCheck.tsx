import { useI18n } from '@/i18n'
import type { BookChapter } from '@/types/book'
export function PublicationCheck({
  chapters,
  content,
}: {
  chapters: BookChapter[]
  content: Record<string, string>
}) {
  const { t } = useI18n()
  const body = chapters.filter((c) => !c.kind || c.kind === 'chapter')
  const empty = body.filter((c) => !content[c.id]?.trim())
  const pending = body.filter((c) => c.status !== 'pronto')
  if (!body.length) return null
  return (
    <details className="rounded-xl border bg-card px-4 py-2 text-sm" open={empty.length > 0}>
      <summary className="cursor-pointer font-medium">
        {t('overview.exportCheck', { count: body.length })} · {t('desk.pending')} {pending.length} ·{' '}
        {t('overview.exportEmpty')} {empty.length}
      </summary>
      <div className="mt-2 space-y-1 break-words text-muted-foreground">
        {empty.length > 0 && (
          <p>
            {t('overview.exportEmpty')} · {empty.map((c) => c.title).join(', ')}
          </p>
        )}
        <p>{t('overview.exportPending', { count: pending.length })}</p>
        {pending.length > 0 && <p>{pending.map((c) => c.title).join(', ')}</p>}
      </div>
    </details>
  )
}
