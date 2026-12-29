import { Paper } from './Paper'
import { GuidedSelect } from './Help'
import { useEffect, useState } from 'react'
import { Button } from '@/components'
import type { BookBundle } from '@/types/book'
import type { Story, explore } from '../../../narrative/index'

export function Publication({
  openLayout,
  artScope,
  select,
  bundle,
  source,
  story,
  edit,
  en,
  report,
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
  report: ReturnType<typeof explore>
  busy: boolean
  request: (mode: 'html' | 'hosted' | 'zip' | 'print') => Promise<void>
}) {
  const [paper, showPaper] = useState(false)
  const [html, setHtml] = useState('')
  const [error, warn] = useState('')
  const [mobile, size] = useState(false)
  const scope = story.scenes.some((s) => s.id === artScope) ? artScope : '-'
  const scene = story.scenes.find((s) => s.id === scope)
  const art = scene ? scene.art : story.art
  const names = new Set(bundle.illustrations.flatMap((i) => (i.assetName ? [i.assetName] : [])))
  if (bundle.meta.coverConfig?.imageName) names.add(bundle.meta.coverConfig.imageName)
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
          <div className="grid gap-3 md:grid-cols-2">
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
                  label: scene ? (en ? 'Inherit' : 'Herdar do livro') : en ? 'None' : 'Sem imagem',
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
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => size(!mobile)}>
              {mobile ? (en ? 'Desktop' : 'Computador') : en ? 'Mobile' : 'Celular'}
            </Button>
            <span className="mr-auto text-sm">
              {report.issues.length +
                report.contradictions.length +
                report.scenarios.filter((s) => !s.ok).length}{' '}
              {en ? 'audit findings' : 'alertas na auditoria'}{' '}
              {report.truncated && (en ? '· Partial search' : '· Busca parcial')}
            </span>
            <Button disabled={busy || !html} onClick={() => request('html')}>
              {en ? 'Offline reader · HTML' : 'Leitor offline · HTML'}
            </Button>
            <Button disabled={busy || !html} variant="outline" onClick={() => request('zip')}>
              {en ? 'Website · ZIP' : 'Site · ZIP'}
            </Button>
            <Button disabled={busy || !html} variant="outline" onClick={() => request('hosted')}>
              {en ? 'Private reader · Node' : 'Leitor privado · Node'}
            </Button>
          </div>
          {error && <p role="alert">{error}</p>}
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
        </>
      )}
    </div>
  )
}
