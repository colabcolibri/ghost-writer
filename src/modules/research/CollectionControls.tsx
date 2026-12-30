import { useState } from 'react'
import { BookOpen, Layers } from 'lucide-react'
import { AppConfirmDialog, Button } from '@/components'
import { useI18n } from '@/i18n'
import type { ResearchScope } from '@/lib/research'

export function Destination({
  value,
  change,
  disabled,
}: {
  value: ResearchScope
  change: (value: ResearchScope) => void
  disabled?: boolean
}) {
  const en = useI18n().locale === 'en'
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-muted/25 p-3 text-xs">
      <span className="font-medium">{en ? 'Save new items to' : 'Salvar novos itens em'}</span>
      <div role="group" aria-label={en ? 'Destination' : 'Destino'} className="flex gap-1">
        {(['book', 'collection'] as const).map((scope) => (
          <Button
            type="button"
            key={scope}
            size="sm"
            disabled={disabled}
            variant={scope === value ? 'default' : 'outline'}
            aria-pressed={scope === value}
            onClick={() => change(scope)}
          >
            {scope === 'book' ? <BookOpen /> : <Layers />}
            {scope === 'book' ? (en ? 'This book' : 'Este livro') : en ? 'Collection' : 'Coleção'}
          </Button>
        ))}
      </div>
      <span className="text-muted-foreground">
        {value === 'collection'
          ? en
            ? 'Volumes with access will see edits to this item.'
            : 'Volumes com acesso verão as alterações deste item.'
          : en
            ? 'Only this volume will see the item.'
            : 'O item ficará só neste volume.'}
      </span>
    </div>
  )
}

export function MoveToCollection({
  name,
  move,
  research,
  disabled,
}: {
  name: string
  move: () => Promise<void>
  research?: boolean
  disabled?: boolean
}) {
  const en = useI18n().locale === 'en'
  const [open, setOpen] = useState(false)
  const label = en ? 'Move to collection' : 'Mover para a coleção'
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        type="button"
        disabled={disabled}
        aria-label={label + ' · ' + name}
        title={label}
        onClick={() => setOpen(true)}
      >
        <Layers />
        <span className="hidden sm:inline">{label}</span>
      </Button>
      <AppConfirmDialog
        open={open}
        onOpenChange={setOpen}
        destructive={false}
        title={label + '?'}
        confirmLabel={label}
        onConfirm={move}
        description={
          research
            ? en
              ? 'The whole research record, including all sources and author checks, will be shared across volumes. Chapter links stay with the original book.'
              : 'A pesquisa inteira, com todas as fontes e conferências, ficará disponível em todos os volumes. Os vínculos com capítulos continuam no livro de origem.'
            : en
              ? 'All volumes will share the same file. Its path and chapter links stay the same. Existing files will never be replaced.'
              : 'Todos os volumes usarão o mesmo arquivo. O caminho e os vínculos com capítulos serão mantidos. Arquivos existentes serão preservados.'
        }
      >
        <p className="break-words font-medium">{name}</p>
      </AppConfirmDialog>
    </>
  )
}
