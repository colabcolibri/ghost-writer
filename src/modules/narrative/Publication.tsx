import { bookImages } from './book-images'
import { Paper } from './Paper'
import { GuidedSelect } from './Help'
import { useEffect, useState } from 'react'
import { Button } from '@/components'
import type { BookBundle } from '@/types/book'
import type { Story } from '../../../narrative/index'

export function Publication({
  openLayout,
  artScope,
  select,
  bundle,
  source,
  story,
  edit,
  en,
  busy,
  request,
}: {
  openLayout: () => void
  artScope: string
  select: (id: string) => void
  bundle: BookBundle
  source: string
  story: Story
  edit: (text: string) => void
  en: boolean
  busy: boolean
  request: (mode: 'html' | 'hosted' | 'zip' | 'print') => Promise<void>
}) {
  const [format, choose] = useState<'html' | 'zip' | 'hosted'>('html')
  const [paper, showPaper] = useState(false)
  const [html, setHtml] = useState('')
  const [error, warn] = useState('')
  const [mobile, size] = useState(false)
  const scope = story.scenes.some((s) => s.id === artScope) ? artScope : '-'
  const scene = story.scenes.find((s) => s.id === scope)
  const art = scene ? scene.art : story.art
  const names = new Set(bookImages(bundle))
  if (art) names.add(art)
  names.add('@bilheteria')
  const { id, title } = bundle.meta
  useEffect(() => {
    if (paper) return
    const ctrl = new AbortController()
    warn('')
    setHtml('')
    fetch('/api/books/' + encodeURIComponent(id) + '/narrative', {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, source }),
    })
      .then(async (res) => {
        const body = await res.json()
        if (!res.ok) throw Error(body.error)
        if (!ctrl.signal.aborted) setHtml(body.html)
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) warn(String(e))
      })
    return () => ctrl.abort()
  }, [id, title, source, paper])
  function setDirective(kind: 'art' | 'theme' | 'lang', value: string) {
    const lines = source.split('\n')
    const start = kind === 'art' && scene ? scene.line : 0
    const end = (story.scenes.find((s) => s.line > start)?.line ?? lines.length + 1) - 1
    const region = lines.slice(start, end).filter((l) => !l.trim().startsWith('@' + kind + ' '))
    if (value !== '-') region.unshift('@' + kind + ' ' + value)
    lines.splice(start, end - start, ...region)
    edit(lines.join('\n'))
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button
          aria-pressed={!paper}
          variant={paper ? 'outline' : 'default'}
          onClick={() => showPaper(false)}
        >
          {en ? 'Digital reader' : 'Leitor digital'}
        </Button>
        <Button
          aria-pressed={paper}
          variant={paper ? 'default' : 'outline'}
          onClick={() => showPaper(true)}
        >
          {en ? 'Printed gamebook' : 'Livro impresso'}
        </Button>
      </div>
      {paper ? (
        <Paper
          openLayout={openLayout}
          config={bundle.meta.layoutConfig}
          pageTemplate={bundle.meta.pageTemplate}
          {...{ id, title, source, en, busy }}
          author={bundle.meta.author}
          proof={() => request('print')}
        />
      ) : (
        <>
          <div className="grid items-start gap-5 @3xl:grid-cols-[18rem_minmax(0,1fr)]">
            <div className="space-y-5">
              <div className="space-y-3 rounded-xl border p-4 bg-card">
                <h3 className="font-semibold">{en ? 'Reader settings' : 'Aparência e idioma'}</h3>
                <GuidedSelect
                  help={
                    en
                      ? 'Changes reader controls only.'
                      : 'Define o idioma dos controles e das instruções de leitura. O texto da história permanece como foi escrito.'
                  }
                  ariaLabel={en ? 'Reader language' : 'Idioma do leitor'}
                  value={story.lang ?? 'pt-BR'}
                  options={[
                    { value: 'pt-BR', label: 'Português' },
                    { value: 'en', label: 'English' },
                  ]}
                  onValueChange={(v) => setDirective('lang', v)}
                />
                <GuidedSelect
                  help={
                    en
                      ? 'Initial appearance of the digital reader.'
                      : 'Define as cores ao abrir o leitor. O leitor pode escolher outro tema durante a partida.'
                  }
                  ariaLabel={en ? 'Default theme' : 'Tema inicial'}
                  value={story.theme ?? 'paper'}
                  options={[
                    { value: 'paper', label: en ? 'Paper' : 'Papel' },
                    { value: 'night', label: en ? 'Night' : 'Noite' },
                    { value: 'snow', label: en ? 'Light' : 'Claro' },
                  ]}
                  onValueChange={(v) => setDirective('theme', v)}
                />
                <GuidedSelect
                  help={
                    en
                      ? 'Set art for the book or override it in one passage.'
                      : 'Escolha entre uma imagem para a obra toda e uma ilustração específica de uma passagem.'
                  }
                  ariaLabel={en ? 'Apply art to' : 'Aplicar imagem a'}
                  value={scope}
                  options={[
                    { value: '-', label: en ? 'Entire book' : 'Livro inteiro' },
                    ...story.scenes.map((s) => ({ value: s.id, label: s.title })),
                  ]}
                  onValueChange={select}
                />
                <GuidedSelect
                  help={
                    en
                      ? 'Select a local illustration to embed in this edition.'
                      : 'Selecione uma ilustração da obra. Herdar mantém a imagem geral. A mídia fica incorporada no arquivo digital.'
                  }
                  ariaLabel={en ? 'Artwork' : 'Ilustração'}
                  value={art ?? '-'}
                  options={[
                    {
                      value: '-',
                      label: scene
                        ? en
                          ? 'Inherit'
                          : 'Herdar do livro'
                        : en
                          ? 'None'
                          : 'Sem imagem',
                    },
                    ...Array.from(names)
                      .filter((n) => n === '@bilheteria' || /\.(webp|png|jpe?g)$/i.test(n))
                      .map((value) => ({
                        value,
                        label: value === '@bilheteria' ? 'A Bilheteria' : value,
                      })),
                  ]}
                  onValueChange={(v) => setDirective('art', v)}
                />
              </div>
              <div className="space-y-3 rounded-xl border p-4 bg-card">
                <h3 className="font-semibold">{en ? 'Export' : 'Exportar'}</h3>
                <GuidedSelect
                  ariaLabel={en ? 'Format' : 'Formato'}
                  help={
                    en
                      ? 'Pick the format for your readers.'
                      : 'O formato define como o leitor abre o livro.'
                  }
                  value={format}
                  onValueChange={(v) => choose(v as typeof format)}
                  options={[
                    {
                      value: 'html',
                      label: en ? 'Offline reader · HTML' : 'Leitor offline · HTML',
                    },
                    { value: 'zip', label: en ? 'Website · ZIP' : 'Site · ZIP' },
                    {
                      value: 'hosted',
                      label: en ? 'Private reader · Node' : 'Leitor privado · Node',
                    },
                  ]}
                />
                <p className="text-sm text-muted-foreground">
                  {format === 'html'
                    ? en
                      ? 'One file to open in a browser.'
                      : 'Um arquivo que o leitor abre no navegador, mesmo sem internet.'
                    : format === 'zip'
                      ? en
                        ? 'Upload these files to a web host.'
                        : 'Arquivos para hospedar em um site.'
                      : en
                        ? 'Requires a server with Node.js.'
                        : 'Requer um servidor com Node.js.'}
                </p>
                <Button className="w-full" disabled={busy || !html} onClick={() => request(format)}>
                  {en ? 'Download edition' : 'Baixar edição'}
                </Button>
                {error && <p role="alert">{error}</p>}
              </div>
            </div>
            <div className="min-w-0 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">{en ? 'Reading preview' : 'Prévia da leitura'}</h3>
                <Button variant="outline" size="sm" onClick={() => size(!mobile)}>
                  {mobile
                    ? en
                      ? 'Desktop'
                      : 'Ver no computador'
                    : en
                      ? 'Mobile'
                      : 'Ver no celular'}
                </Button>
              </div>
              {html && (
                <iframe
                  className="mx-auto block h-[76vh] min-h-96 max-w-full rounded-xl border"
                  width={mobile ? 390 : '100%'}
                  sandbox="allow-scripts allow-modals allow-downloads"
                  title={en ? 'Preview' : 'Prévia da leitura'}
                  srcDoc={html}
                />
              )}
              <p className="text-muted-foreground text-sm">
                {en
                  ? 'Isolated preview. Saved games are available in the exported reader.'
                  : 'A prévia é isolada. As partidas ficam disponíveis no leitor exportado.'}
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
