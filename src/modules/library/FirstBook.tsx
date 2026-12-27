import { FolderOpen, Plus } from 'lucide-react'
import { Button } from '@/components'
import { useI18n } from '@/i18n'

export function FirstBook({ create, folder, settings }: { create: () => void, folder: string | null, settings: () => void }) {
  const { t } = useI18n()
  return (
    <section className="first-book mx-auto flex max-w-xl flex-col items-center gap-4 py-[6vh] text-center">
      <svg viewBox="0 0 300 152" className="mb-1 w-64 max-w-full" fill="none" aria-hidden="true">
        <circle cx="150" cy="71" r="66" fill="var(--cover-gold)" opacity=".23" />
        <circle cx="150" cy="62" r="30" fill="var(--cover-gold)" />
        <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M37 134h226M75 143h44m51 0h60M78 42l8 3 6-7m113-13 6 4 9-5" />
          <path d="M43 69q64-8 107 17 42-25 107-17l14 60q-78-7-121 9-43-16-121-9z" fill="var(--shelf-ink)" />
          <path d="M51 61q57-6 99 23 42-29 99-23l13 61q-66-7-112 13-46-20-112-13z" fill="var(--card)" />
          <path d="M150 84v51M60 55q49-2 90 29 41-31 90-29" />
          {Array.from({ length: 5 }, (_, i) => <path key={i} opacity=".38" transform={`translate(0 ${i*7})`}
            d="M68 79q33 0 67 12m30 0q34-12 67-12" />)}
        </g>
      </svg>
      <h2 className="font-serif text-3xl tracking-tight">{t('library.firstTitle')}</h2>
      <p className="text-muted-foreground max-w-sm text-sm leading-relaxed">{t('library.firstBody')}</p>
      <Button className="mt-2" onClick={create}><Plus />{t('library.createButton')}</Button>
      {folder && <Button variant="ghost" className="text-muted-foreground max-w-full text-xs" title={t('library.savedHere')}
        onClick={settings}><FolderOpen /><span className="truncate">{folder}</span></Button>}
    </section>
  )
}
