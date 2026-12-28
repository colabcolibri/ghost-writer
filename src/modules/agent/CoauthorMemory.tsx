import { useState } from 'react'
import { AppSelect, Button, Textarea, Label } from '@/components'
import { useI18n } from '@/i18n'
import { useCoauthorResource } from './use-coauthor-resource'
import type { WorkshopProps } from './CoauthorTools'
type Preference = {
  scope: 'library' | 'collection' | 'book' | 'part' | 'chapter'
  text: string
  version: string
}
export default function Memory({ bookId, chapterId, draftNote }: WorkshopProps) {
  const { t } = useI18n()
  const target = { bookId, ...(chapterId ? { chapterId } : {}) }
  const { rows, busy, error, save } = useCoauthorResource<Preference>(
    'memory?' + new URLSearchParams(target),
  )
  const [scope, setScope] = useState('book')
  const item = rows.find((x) => x.scope === scope)
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState(false)
  const current = item?.text ?? ''
  const suggestion =
    draftNote && !current.includes(draftNote) ? [current, draftNote].filter(Boolean).join('\n') : current
  const text = edits[scope] ?? suggestion
  return (
    <section className="space-y-4">
      <p className="text-muted-foreground">{t('workshop.memoryHelp')}</p>
      <AppSelect
        ariaLabel={t('workshop.scope')}
        value={scope}
        disabled={busy}
        onValueChange={(value) => {
          setScope(value)
          setSaved(false)
        }}
        options={rows.map((x) => ({ value: x.scope, label: t(`workshop.${x.scope}`) }))}
      />
      {item && (
        <>
          <Label htmlFor="author-notes">{t('workshop.preference')}</Label>
          <Textarea
            id="author-notes"
            className="min-h-40"
            maxLength={1200}
            value={text}
            disabled={busy}
            placeholder={t('workshop.example')}
            onChange={(e) => {
              setSaved(false)
              setEdits({ ...edits, [scope]: e.target.value })
            }}
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground text-xs" role="status">
              {saved ? t('workshop.saved') : text.length + ' / 1200'}
            </span>
            <Button
              disabled={busy || text.length > 1200 || text.trim() === item.text}
              onClick={async () => {
                if (await save({ ...target, scope, version: item.version, text })) {
                  setEdits({ ...edits, [scope]: text.trim() })
                  setSaved(true)
                }
              }}
            >
              {t('common.save')}
            </Button>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
