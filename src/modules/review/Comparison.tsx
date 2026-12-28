import { useEffect, useRef } from 'react'
import { ArrowLeftRight, Sparkles } from 'lucide-react'
import { Button } from '@/components'
import { useI18n } from '@/i18n'
import type { ReviewReport } from '@/types/review'

interface Props {
  edges: NonNullable<ReviewReport['selection']>
  reverse: () => void
  prepare: () => void
}
export function Comparison({ edges, reverse, prepare }: Props) {
  const { t, locale } = useI18n()
  const panel = useRef<HTMLDivElement>(null)
  useEffect(()=>{panel.current?.scrollIntoView({block:'nearest'})},[])
  return (
    <div ref={panel} className="space-y-3 rounded-2xl border border-primary/30 bg-primary/5 p-4">
      <div className="grid gap-3 md:grid-cols-2">
        {edges.map((edge, i) => (
          <div key={edge.id} className="min-w-0 rounded-xl bg-background p-4">
            <p className="font-medium text-primary">
              {t(i ? 'desk.start' : 'desk.end')} · {edge.title}
            </p>
            <p className="mt-1 text-muted-foreground">
              {edge.words.toLocaleString(locale)} {t('desk.words')} · {t('desk.alerts')} {edge.alerts}
            </p>
            <p className="mt-3 whitespace-pre-wrap break-words font-serif text-base leading-relaxed">
              {edge.text || t('desk.noText')}
            </p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button size="sm" variant="outline" onClick={reverse}>
          <ArrowLeftRight />
          {t('desk.swap')}
        </Button>
        <Button size="sm" disabled={edges.some((edge) => !edge.text)} onClick={prepare}>
          <Sparkles />
          {t('desk.compare')}
        </Button>
      </div>
    </div>
  )
}
