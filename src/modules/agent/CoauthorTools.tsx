import { lazy, Suspense, useState } from 'react'
import { NotebookPen } from 'lucide-react'
import { Button } from '@/components'
import { useI18n } from '@/i18n'
const Workshop = lazy(() => import('./CoauthorWorkshop'))
export type SkillChoice = { slug: string; name: string }
export type WorkshopProps = {
  bookId: string
  draftNote?: string
  chapterId?: string
  onChoose?: (skill: SkillChoice) => void
}
export function CoauthorTools(props: WorkshopProps) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        title={t('workshop.title')}
        aria-label={t('workshop.title')}
        onClick={() => setOpen(true)}
      >
        <NotebookPen />
        {t('workshop.tools')}
      </Button>
      {open && (
        <Suspense fallback={<span role="status">{t('common.loading')}</span>}>
          <Workshop
            {...props}
            key={JSON.stringify([props.bookId, props.chapterId])}
            close={() => setOpen(false)}
          />
        </Suspense>
      )}
    </>
  )
}
