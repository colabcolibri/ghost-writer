import { useEffect, useRef, useState } from 'react'
import { BookMarked } from 'lucide-react'
import { Button } from '@/components'
import { useI18n } from '@/i18n'
import type { ChatMessage } from '@/lib/agent-chat-store'
import { chatResearchInput, researchEvent, researchIntent } from '@/lib/research-chat'
import { researchAction } from './repository'

export function ChatResearch({
  bookId,
  message,
  question,
  open,
  saved,
}: {
  bookId: string
  message: ChatMessage
  question: string
  open: (id?: string) => void
  saved: (id: string) => void
}) {
  const en = useI18n().locale === 'en'
  const [state, setState] = useState<'ready' | 'saving' | 'failed'>('ready')
  const attempted = useRef(false)
  const event = researchEvent(message)
  const intent = researchIntent(question)
  const automatic =
    message.researchBook === bookId &&
    message.researchComplete &&
    intent !== 'private' &&
    event !== 'record' &&
    (event === 'web' || (intent === 'request' && event !== 'read'))
  async function save() {
    setState('saving')
    try {
      const item = await researchAction(bookId, {
        action: 'save',
        origin: 'chat',
        input: chatResearchInput(message, question),
      })
      saved(item.id)
      setState('ready')
    } catch {
      setState('failed')
    }
  }
  useEffect(() => {
    if (!automatic || attempted.current || message.researchId) return
    attempted.current = true
    void save()
  }, [automatic, message.researchId])
  const id = message.researchId
  const link = id || event === 'record' || event === 'read'
  const excerpt = message.content.trim().length > 6000
  const compact = !link && !automatic && state === 'ready'
  const text = id
    ? excerpt
      ? en
        ? 'Excerpt saved'
        : 'Trecho salvo'
      : en
        ? 'Research saved'
        : 'Pesquisa salva'
    : event === 'record'
      ? en
        ? 'Check saved research'
        : 'Conferir pesquisas'
      : event === 'read'
        ? en
          ? 'View research'
          : 'Ver pesquisas'
        : state === 'failed'
          ? en
            ? 'Save failed · retry'
            : 'Falha ao salvar · tentar de novo'
          : state === 'saving'
            ? en
              ? 'Saving…'
              : 'Salvando…'
            : message.content.length > 6000
              ? en
                ? 'Save first 6,000 characters'
                : 'Salvar primeiros 6.000 caracteres'
              : en
                ? 'Save research'
                : 'Salvar pesquisa'
  return (
    <Button
      title={text}
      aria-label={text}
      className="mr-auto h-7 gap-1 px-1 text-xs text-muted-foreground"
      size="sm"
      variant="ghost"
      disabled={state === 'saving'}
      onClick={() => (link ? open(id) : void save())}
    >
      <BookMarked className="size-3.5" />
      {!compact && text}
    </Button>
  )
}
