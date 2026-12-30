import { resolveBookLayout, printFamilies } from '@/lib/editorial/layout.ts'
import { printTemplate } from '@/lib/editorial/page-model.ts'
import { manuscriptStyle } from '@/lib/manuscript-style'
import { PAGE_TEMPLATES } from '../editorial/page-templates'
import type { BookLayoutConfig, PageTemplateId } from '@/types/book'
import { SceneProse } from './SceneProse'
import { useState, useEffect, type CSSProperties } from 'react'
import { Button, Input, ScrollArea } from '@/components'
import { defaults, type EditionOptions, type PaperSection } from '../../../narrative/paper'
import { GuidedSelect, Help } from './Help'

type Edition = {
  variants: { id: string; title: string; count: number }[]
  pages: number
  index: (PaperSection & { page: number })[]
  unseen: string[]
  untested: number[]
  pdf: string
}
type Props = {
  openLayout: () => void
  config?: BookLayoutConfig
  pageTemplate?: PageTemplateId
  id: string
  title: string
  author: string
  source: string
  en: boolean
  proof: () => void
  busy: boolean
}
export function Paper({
  openLayout,
  config,
  pageTemplate,
  id,
  title,
  author,
  source,
  en,
  proof,
  busy,
}: Props) {
  const layout = resolveBookLayout(config)
  const { template, margin } = printTemplate(pageTemplate)
  const [paper, set] = useState<EditionOptions>(defaults)
  const [edition, receive] = useState<Edition>()
  const [error, warn] = useState('')
  const [history, go] = useState<number[]>([])
  const [seed, input] = useState('1')
  const valid = /^\d+$/.test(seed) && Number(seed) <= 4294967295
  useEffect(() => {
    const ctrl = new AbortController()
    go([])
    receive(undefined)
    warn('')
    if (!valid) return
    const timeout = setTimeout(async () => {
      try {
        const res = await fetch('/api/books/' + encodeURIComponent(id) + '/narrative', {
          method: 'POST',
          signal: ctrl.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, source, author, paper }),
        })
        const data = await res.json()
        if (!res.ok) throw Error(data.error)
        if (!ctrl.signal.aborted) receive(data)
      } catch (e) {
        if (!ctrl.signal.aborted) warn((e as Error).message)
      }
    }, 250)
    return () => {
      clearTimeout(timeout)
      ctrl.abort()
    }
  }, [paper, id, author, title, source, valid, config, template])
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!edition) {
      setUrl('')
      return
    }
    const data = edition.pdf
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
    const objectUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [edition])
  const scene = edition?.index[(history.at(-1) ?? 1) - 1]
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {en
          ? 'Text-only A5. The engine converts decisions into numbered sections. Different memories may create multiple versions of one passage.'
          : 'Edição A5 em texto. A engine resolve as escolhas e numera cada trecho. Uma mesma passagem pode ganhar versões diferentes conforme as decisões anteriores. O leitor só precisa seguir os números.'}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
        <div>
          <strong>{PAGE_TEMPLATES[template].name} · A5</strong>
          <p className="text-muted-foreground">
            {printFamilies[layout.fontFamily]} · {layout.fontSize + 'px'} ·{' '}
            {en ? 'Line height' : 'Entrelinha'} {layout.lineHeight} ·{' '}
            {en ? 'Paragraph gap' : 'Entre parágrafos'} {layout.paragraphGap + 'px'} ·{' '}
            {en ? 'Indent' : 'Recuo'} {layout.firstLineIndent + 'px'}
          </p>
        </div>
        <Button variant="outline" onClick={openLayout}>
          {en ? 'Edit layout' : 'Ajustar diagramação'}
        </Button>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <GuidedSelect
          ariaLabel={en ? 'Numbering' : 'Numeração'}
          help={
            en
              ? 'Section 1 always starts the story. Shuffle to keep outcomes apart.'
              : 'A seção 1 sempre abre a história. A ordem do manuscrito agrupa variações. Embaralhar distribui os trechos pelo livro sem alterar as escolhas.'
          }
          value={paper.order}
          onValueChange={(v) => {
            if (v === 'source') input(String(paper.seed))
            set({ ...paper, order: v === 'source' ? 'source' : 'shuffle' })
          }}
          options={[
            { value: 'source', label: en ? 'Manuscript order' : 'Ordem do manuscrito' },
            { value: 'shuffle', label: en ? 'Shuffle' : 'Embaralhar' },
          ]}
        />
        <GuidedSelect
          ariaLabel={en ? 'Pagination' : 'Paginação'}
          help={
            en
              ? 'Long sections continue onto the next page. Page references update automatically.'
              : 'Trechos longos continuam na página seguinte. A referência aponta para a página em que a seção começa. A opção contínua aproveita o espaço livre. Abrir toda seção em nova página pode deixar áreas em branco.'
          }
          value={paper.separate ? 'page' : 'compact'}
          onValueChange={(v) => set({ ...paper, separate: v === 'page' })}
          options={[
            { value: 'compact', label: en ? 'Continuous (book)' : 'Contínua (livro)' },
            {
              value: 'page',
              label: en ? 'Start on a fresh page' : 'Começar cada seção em nova página',
            },
          ]}
        />
        {paper.order === 'shuffle' && (
          <div>
            <div className="flex items-center text-sm">
              {en ? 'Seed' : 'Semente'}
              <Help
                label={en ? 'Seed' : 'Semente'}
                text={
                  en
                    ? 'Reuse this number to reproduce the same order.'
                    : 'Use o mesmo número com a mesma fonte para repetir a distribuição. Altere para testar outra ordem.'
                }
              />
            </div>
            <Input
              aria-label={en ? 'Seed' : 'Semente'}
              value={seed}
              inputMode="numeric"
              onChange={(e) => {
                input(e.target.value)
                if (/^\d+$/.test(e.target.value) && Number(e.target.value) <= 4294967295)
                  set({ ...paper, seed: Number(e.target.value) })
              }}
            />
          </div>
        )}
      </div>
      {!valid ? (
        <p role="alert">
          {en
            ? 'Enter an integer from 0 to 4294967295.'
            : 'Informe um inteiro entre 0 e 4294967295.'}
        </p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : !edition ? (
        <p role="status">{en ? 'Paginating…' : 'Calculando páginas e destinos…'}</p>
      ) : (
        scene && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>
                {edition.index.length} {en ? 'sections' : 'seções'} · {edition.pages}{' '}
                {en ? 'pages' : 'páginas'}
              </p>
              {url && (
                <a
                  className="text-sm underline"
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {en ? 'View actual PDF' : 'Ver PDF paginado'}
                </a>
              )}
              <Button
                disabled={!url}
                onClick={() => {
                  const a = document.createElement('a')
                  a.href = url
                  a.download = id + '-A5.pdf'
                  a.click()
                }}
              >
                {en ? 'Download PDF · A5' : 'Baixar PDF · A5'}
              </Button>
            </div>
            {!!edition.variants?.length && (
              <details className="rounded-lg border p-3 text-sm">
                <summary className="cursor-pointer font-medium">
                  {en ? 'Why so many sections?' : 'Por que tantas seções?'}
                </summary>
                <p className="my-2 text-muted-foreground">
                  {en
                    ? 'To play without a tracking sheet, a scene needs separate numbers when earlier decisions change its text, arrival note, choices or later destinations. Identical paths share a number.'
                    : 'Para jogar sem ficha, uma cena ganha números diferentes quando decisões anteriores mudam o texto, a nota de chegada, as escolhas ou os destinos futuros. Caminhos equivalentes compartilham um número.'}
                </p>
                <ol className="divide-y">
                  {edition.variants.map(({ id, title, count }) => (
                    <li key={id} className="flex items-baseline justify-between gap-3 py-1.5">
                      <span className="min-w-0 break-words">{title || id}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {count} {en ? 'versions' : 'versões'}
                      </span>
                    </li>
                  ))}
                </ol>
              </details>
            )}
            {!!edition.unseen.length && (
              <p role="alert">
                {en ? 'Unreachable passages omitted' : 'Passagens sem acesso excluídas da edição'} ·{' '}
                {edition.unseen.join(', ')}
              </p>
            )}
            {!!edition.untested.length && (
              <p role="alert">
                {en ? 'Unavailable choices on lines' : 'Escolhas indisponíveis nas linhas'} ·{' '}
                {edition.untested.join(', ')}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={!history.length}
                onClick={() => go(history.slice(0, -1))}
              >
                {en ? 'Back' : 'Voltar'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => go([])}>
                {en ? 'Restart' : 'Recomeçar'}
              </Button>
              <span className="ml-auto text-sm text-muted-foreground">
                {en ? 'Route check' : 'Conferência de rotas'} · {scene.id}
              </span>
            </div>
            <article
              className="mx-auto max-w-[14.8cm] space-y-2 rounded-sm border bg-white p-5 sm:py-8 font-serif text-base leading-snug text-[#1c1917] shadow-sm"
              style={{ paddingInline: `min(8vw,${margin}mm)` }}
            >
              <h3 className="text-center text-3xl">{scene.number}</h3>
              <div
                className="type-manuscript gamebook-print-preview break-words"
                style={
                  {
                    fontFamily: printFamilies[layout.fontFamily],
                    ...manuscriptStyle(layout.fontSize),
                    '--section-gap': layout.paragraphGap + 'px',
                    '--section-indent': layout.firstLineIndent + 'px',
                    '--opening-indent':
                      (layout.editorialRules.noIndentAfterHeading ? 0 : layout.firstLineIndent) +
                      'px',
                    lineHeight: layout.lineHeight,
                    textAlign: layout.textAlign === 'left' ? 'left' : 'justify',
                  } as CSSProperties
                }
              >
                <SceneProse text={scene.text} arrival={scene.arrival} bookId={id} en={en} />
              </div>
              {scene.links.map((link, i) => (
                <button
                  type="button"
                  className="mt-2 block w-full cursor-pointer border-t py-2 text-left hover:underline"
                  key={i}
                  onClick={() => go([...history, link.to])}
                >
                  <em>{link.label}</em>
                  <strong className="ml-3 text-sm">
                    {en ? 'Go to section ' : 'Vá para a seção '}
                    {link.to} · p. {edition.index[link.to - 1].page}
                  </strong>
                </button>
              ))}
              {scene.end && <p className="text-center italic">{en ? 'The End' : 'Fim'}</p>}
              <p className="text-center text-sm">p. {scene.page}</p>
            </article>
            <details>
              <summary className="cursor-pointer">
                {en ? 'Section index' : 'Índice de conferência'}
              </summary>
              <ScrollArea className="max-h-60">
                {edition.index.map((s) => (
                  <Button
                    variant="ghost"
                    key={s.number}
                    className="w-full justify-start"
                    onClick={() => go([...history, s.number])}
                  >
                    {s.number} · {s.id} · p. {s.page}
                  </Button>
                ))}
              </ScrollArea>
            </details>
          </>
        )
      )}
      <div className="space-y-2 border-t pt-4">
        <p className="text-sm text-muted-foreground">
          {en
            ? 'For dice and manual record keeping, review the rules before printing.'
            : 'Se a obra usa dados ou exige anotações, baixe a prova com ficha e revise as regras manualmente antes de imprimir.'}
        </p>
        <Button variant="outline" disabled={busy} onClick={proof}>
          {en ? 'Manual proof · HTML' : 'Prova com ficha · HTML'}
        </Button>
      </div>
    </div>
  )
}
