import type { LibraryTarget } from '@/lib/library-target'
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { AppDialog, Button, Input, Label, Textarea } from '@/components'
import { useI18n } from '@/i18n'
import type { ResearchScope } from '@/lib/research'
import { Destination } from './CollectionControls'
import { researchAction } from './repository'

export function NewReference({
  bookId,
  shared,
  saved,
}: {
  bookId: LibraryTarget
  shared: boolean
  saved: () => void
}) {
  const en = useI18n().locale === 'en'
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [scope, setScope] = useState<ResearchScope>('book')
  const [error, setError] = useState('')
  const label = en ? 'Add reference' : 'Adicionar referência'
  const fields = [
    ['title', en ? 'Title' : 'Título'],
    ['author', en ? 'Author' : 'Autoria'],
    ['year', en ? 'Year' : 'Ano'],
    ['url', 'URL'],
    ['doi', 'DOI'],
    ['isbn', 'ISBN'],
    ['location', en ? 'Page or location' : 'Página ou localização'],
  ]
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const source = Object.fromEntries(
      [...form].map(([key, v]) => [key, String(v).trim()]).filter(([, v]) => v),
    )
    if (source.doi) source.doi = source.doi.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
    setBusy(true)
    setError('')
    try {
      await researchAction(bookId, {
        action: 'save',
        origin: 'author',
        input: {
          scope: typeof bookId !== 'string' ? 'collection' : shared ? scope : 'book',
          question: source.title,
          summary: source.evidence || source.title,
          sources: [source],
        },
      })
      saved()
      setOpen(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Button
        size="sm"
        onClick={() => {
          setScope('book')
          setError('')
          setOpen(true)
        }}
      >
        <Plus />
        {label}
      </Button>
      <AppDialog
        open={open}
        onOpenChange={setOpen}
        title={label}
        description={
          en
            ? 'A research entry will be created. Check its source in Research before exporting the bibliography.'
            : 'Será criada uma pesquisa. Confira a fonte em Pesquisas antes de exportar a bibliografia.'
        }
        footer={
          <Button form="reference-form" type="submit" disabled={busy}>
            {en ? 'Save reference' : 'Salvar referência'}
          </Button>
        }
      >
        <form id="reference-form" className="space-y-4" onSubmit={submit}>
          {shared && <Destination value={scope} change={setScope} disabled={busy} />}
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map(([name, caption]) => (
              <div
                key={name}
                className={name === 'title' ? 'sm:col-span-2 space-y-1' : 'space-y-1'}
              >
                <Label htmlFor={'reference-' + name}>
                  {caption}
                  {name === 'title' ? ' *' : ''}
                </Label>
                <Input
                  id={'reference-' + name}
                  name={name}
                  type={name === 'url' ? 'url' : 'text'}
                  required={name === 'title'}
                  pattern={name === 'year' ? '[0-9]{4}' : undefined}
                  maxLength={
                    name === 'url' ? 2048 : name === 'doi' ? 250 : name === 'isbn' ? 24 : 500
                  }
                />
              </div>
            ))}
          </div>
          <Label htmlFor="reference-evidence">{en ? 'Notes or excerpt' : 'Notas ou trecho'}</Label>
          <Textarea id="reference-evidence" name="evidence" maxLength={1200} rows={3} />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </form>
      </AppDialog>
    </>
  )
}
