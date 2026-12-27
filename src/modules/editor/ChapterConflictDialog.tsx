import { useState } from 'react'
import { AppDialog, Button, Textarea } from '@/components'
import { useI18n } from '@/i18n'

interface Props {
  discard?: () => void
  title: string
  current: string
  draft: string
  resolve: (merged?: string) => void
}

export function ChapterConflictDialog({ title, current, draft, resolve, discard }: Props) {
  const { t } = useI18n()
  const [text, setText] = useState(draft)
  return (
    <AppDialog open onOpenChange={open => { if (!open) resolve() }}
      title={t(discard?'recovery.draft':'conflict.heading') + ' · ' + title} description={t(discard?'recovery.instructions':'conflict.instructions')}
      maxWidthClass="w-[94vw] sm:max-w-5xl"
      footer={<>
        {discard && <Button variant="ghost" onClick={discard}>{t('recovery.discard')}</Button>}
        <Button variant="outline"  onClick={() => resolve()}>{t('common.close')}</Button>
        <Button onClick={() => resolve(text)}>{t('conflict.save')}</Button>
      </>}>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="space-y-2 text-sm">{t('conflict.disk')}
          <Textarea className="h-[34vh] resize-none overflow-y-auto" readOnly value={current} />
        </label>
        <label className="space-y-2 text-sm">{t('conflict.draft')}
          <Textarea className="h-[34vh] resize-none overflow-y-auto" value={text} onChange={event => setText(event.target.value)} />
        </label>
      </div>
    </AppDialog>
  )
}
