import { Button } from '@/components'
import { useI18n } from '@/i18n'
import { entryReviewPrompt, type EntryReview } from '@/lib/entry-review'

export function EntryReviewButton({ ask, ...target }: EntryReview & { ask: (prompt: string) => void }) {
  const en = useI18n().locale === 'en'
  return (
    <Button
      size="sm"
      variant="outline"
      title={en ? 'Prepare a draft for you to send' : 'Prepara um rascunho para você enviar'}
      onClick={() => ask(entryReviewPrompt(target, en))}
    >
      {en ? 'Review with Coauthor' : 'Avaliar com Coautor'}
    </Button>
  )
}
