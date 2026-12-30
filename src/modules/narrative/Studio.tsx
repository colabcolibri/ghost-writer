import { bookImages } from './book-images'
import { DraftRecovery } from './DraftRecovery'
import { Management } from './Management'
import { History } from './History'
import { StoryExamples, StudioGuide, studioSections, type Panel } from './StudioGuide'
import { useStoryConfirmation } from './useStoryConfirmation'
import { CommandMenu } from '@ghost/ui/base'
import {
  CircleHelp,
  CodeXml,
  Download,
  Ellipsis,
  FileUp,
  History as HistoryIcon,
  Redo2,
  Sparkles,
  Undo2,
} from 'lucide-react'
import { CoauthorGuide } from './CoauthorGuide'
import { Proposal } from './Proposal'
import { Regression } from './Regression'
import { PassageEditor } from './PassageEditor'
import { Publication } from './Publication'
import { Plot } from './Plot'
import { useAudit } from './useAudit'
import { MapView } from './MapView'
import { templates } from '../../../narrative/presets'
import { useEffect, useMemo, useState, useRef } from 'react'
import { AppDialog, Button, Textarea, Input } from '@/components'
import type { BookBundle } from '@/types/book'
import { compile, insertTest, newPassage } from '../../../narrative/index'
import { example } from '../../../narrative/example'
import { download, useNarrative } from './useNarrative'
import { Assistant } from './Assistant'
import { Lab } from './Lab'

export function Studio({
  openLayout,
  focus,
  agentBusy,
  bundle,
  en,
  close,
  ask,
}: {
  openLayout: () => void
  agentBusy: boolean
  focus: (label: string) => void
  bundle: BookBundle
  en: boolean
  close?: () => void
  ask: (prompt: string) => void
}) {
  const { id, title } = bundle.meta
  const [pendingReview, markReview] = useState(false)
  const {
    file,
    url,
    proposal,
    syncVersion,
    review,
    undo,
    redo,
    drafts,
    skip,
    resume,
    discard,
    source,
    edit,
    request,
    error,
    busy,
  } = useNarrative(id, title, agentBusy, pendingReview, en)
  const [artScope, chooseScope] = useState('-')
  const [visual, toggle] = useState(true)
  const [active, select] = useState('')
  const [tab, open] = useState<Panel>('writing')
  const [tree, setTree] = useState(false)
  const { requestConfirmation, confirmation } = useStoryConfirmation()
  const [dialog, show] = useState<'guide' | 'examples' | 'history' | 'coauthor'>()
  const upload = useRef<HTMLInputElement>(null)
  const [importError, warnImport] = useState('')
  function leaveReview(proceed: () => void) {
    if (!pendingReview) return proceed()
    requestConfirmation({
      title: en ? 'Discard unsaved review?' : 'Descartar a revisão ainda não salva?',
      description: en
        ? 'Changes to the editorial note and stage will be lost. The manuscript will stay unchanged.'
        : 'As mudanças na nota e na etapa editorial serão perdidas. O texto da história será mantido.',
      confirmLabel: en ? 'Discard review' : 'Descartar revisão',
      onConfirm: () => {
        markReview(false)
        proceed()
      },
    })
  }
  function loadDraft(text: string) {
    select('')
    edit(text)
    open('writing')
    try {
      compile(text)
      toggle(true)
    } catch {
      toggle(false)
    }
    show(undefined)
  }
  useEffect(() => {
    if (!pendingReview) return
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [pendingReview])
  function write(id: string) {
    select(id)
    toggle(true)
    open('writing')
  }
  function manage(id: string) {
    select(id)
    open('management')
  }
  function map(id: string) {
    select(id)
    open('map')
  }
  const [route, setRoute] = useState<number[]>([])
  const editor = useRef<HTMLTextAreaElement>(null)
  // The blank scene stays virtual until the first writing or planning edit.
  const workingSource = source || newPassage(en ? '@lang en' : '', en ? 'Opening' : 'Início').source
  const { story, message } = useMemo(() => {
    try {
      return { story: compile(workingSource) }
    } catch (e) {
      return { message: (e as Error).message }
    }
  }, [workingSource])
  const [seed, setSeed] = useState(1)
  const { report, failure } = useAudit(tab === 'writing' ? undefined : story, seed)
  function jump(line: number) {
    toggle(false)
    open('writing')
    requestAnimationFrame(() => {
      const el = editor.current
      if (!el) return
      const offset =
        source
          .split('\n')
          .slice(0, line - 1)
          .join('\n').length + (line > 1 ? 1 : 0)
      el.focus()
      el.setSelectionRange(offset, offset + (source.split('\n')[line - 1]?.length ?? 0))
      el.scrollTop = Math.max(0, (line - 4) * parseFloat(getComputedStyle(el).lineHeight))
    })
  }
  function play(path: number[]) {
    setRoute(path)
    open('play')
  }
  const tabs = studioSections(en)
  const dirty = source !== file?.source || drafts.length > 0
  const passage =
    (tab === 'writing' && !!source && visual && active !== '-') ||
    tab === 'map' ||
    tab === 'management'
      ? (story?.scenes.find((s) => s.id === active) ?? story?.scenes[0])?.id
      : undefined
  const label = [
    en ? 'Gamebook' : 'Livro-jogo',
    tabs[tab].label,
    passage,
    pendingReview ? (en ? 'Unsaved review' : 'Revisão não salva') : null,
    dirty ? (en ? 'Unsaved draft' : 'Rascunho não salvo') : null,
  ]
    .filter(Boolean)
    .join(' · ')
  useEffect(() => {
    focus(label)
    return () => focus('')
  }, [label, focus])
  return (
    <div className="min-w-0 space-y-5">
      {confirmation}
      <header className="flex flex-wrap items-center justify-between gap-3">
        {close && (
          <Button variant="ghost" onClick={() => leaveReview(close)}>
            {en ? '← Overview' : '← Visão geral'}
          </Button>
        )}
        <div className="min-w-0 flex-1 basis-48">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            {en ? 'Gamebook' : 'Livro-jogo'}
          </p>
          <h1 className="font-serif text-2xl font-semibold leading-tight">{title}</h1>
        </div>
        {file && !drafts.length && (
          <div className="flex flex-wrap items-center gap-1">
            <Button size="sm" variant="ghost" onClick={() => show('guide')}>
              <CircleHelp />
              {en ? 'How to use' : 'Como usar'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => show('coauthor')}>
              <Sparkles />
              {en ? 'Coauthor' : 'Coautor'}
            </Button>
            <CommandMenu
              title={en ? 'Manuscript' : 'Manuscrito'}
              trigger={
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={en ? 'More tools' : 'Mais ferramentas'}
                >
                  <Ellipsis />
                </Button>
              }
              sections={[
                {
                  items: [
                    {
                      label: en ? 'Saved versions' : 'Versões salvas',
                      icon: <HistoryIcon />,
                      run: () => show('history'),
                    },
                    { label: en ? 'Check proposals' : 'Ver propostas', run: () => review() },
                  ],
                },
                {
                  title: 'Ghost Script',
                  items: [
                    {
                      label: en ? 'Show script' : 'Ver código',
                      icon: <CodeXml />,
                      run: () =>
                        leaveReview(() => {
                          toggle(false)
                          open('writing')
                        }),
                    },
                    {
                      label: en ? 'Import script' : 'Importar história',
                      hint: '.ghost · .txt',
                      icon: <FileUp />,
                      run: () => upload.current?.click(),
                    },
                    !!source && {
                      label: en ? 'Download script' : 'Baixar história',
                      hint: '.ghost',
                      icon: <Download />,
                      run: () => download(id + '.ghost', source),
                    },
                  ],
                },
              ]}
            />
            <input
              type="file"
              hidden
              ref={upload}
              accept=".ghost,.txt"
              onChange={async (event) => {
                const f = event.target.files?.[0]
                event.target.value = ''
                if (!f) return
                try {
                  const text = await f.text()
                  if (!text.trim()) throw Error(en ? 'The file is empty.' : 'O arquivo está vazio.')
                  warnImport('')
                  requestConfirmation({
                    title: en ? 'Import this story?' : 'Importar esta história?',
                    description:
                      (pendingReview
                        ? en
                          ? 'Unsaved review changes will be lost. '
                          : 'As alterações da revisão não salva serão perdidas. '
                        : '') +
                      f.name +
                      ' · ' +
                      (en
                        ? 'This file will become the current draft. Save to replace the manuscript.'
                        : 'O conteúdo do arquivo substituirá o rascunho no editor. A versão salva só muda quando você salvar.'),
                    confirmLabel: en ? 'Import' : 'Importar',
                    destructive: false,
                    onConfirm: () => {
                      markReview(false)
                      loadDraft(text)
                    },
                  })
                } catch (e) {
                  warnImport(String(e))
                }
              }}
            />
            {dirty || busy ? (
              <Button size="sm" disabled={busy} onClick={() => request('save')}>
                {busy ? (en ? 'Please wait…' : 'Aguarde…') : en ? 'Save' : 'Salvar'}
              </Button>
            ) : source ? (
              <span className="px-2 text-sm text-muted-foreground" role="status">
                {en ? 'Saved' : 'Salvo'}
              </span>
            ) : null}
          </div>
        )}
      </header>
      {(error || importError) && (
        <p role="alert" className="text-sm">
          {error || importError}
        </p>
      )}
      {drafts.length && file ? (
        <DraftRecovery {...{ en, id, drafts, base: file, discard, resume, skip }} />
      ) : (
        file && (
          <>
            {dialog === 'guide' && <StudioGuide en={en} close={() => show(undefined)} />}
            {dialog === 'examples' && (
              <StoryExamples en={en} close={() => show(undefined)} choose={loadDraft} />
            )}
            {dialog === 'coauthor' && (
              <AppDialog
                open
                onOpenChange={(v) => {
                  if (!v) show(undefined)
                }}
                title={en ? 'Work with the coauthor' : 'Criar com o coautor'}
                maxWidthClass="max-w-2xl"
              >
                <CoauthorGuide
                  {...{ en, dirty, passage }}
                  ask={(text) => {
                    show(undefined)
                    ask(text)
                  }}
                />
              </AppDialog>
            )}
            {dialog === 'history' && (
              <AppDialog
                open
                onOpenChange={(v) => {
                  if (!v) show(undefined)
                }}
                title={en ? 'Saved versions' : 'Versões salvas'}
                maxWidthClass="max-w-3xl"
              >
                <History
                  {...{ url, source, en }}
                  restore={(text) => {
                    show(undefined)
                    leaveReview(() => loadDraft(text))
                  }}
                />
              </AppDialog>
            )}
            {proposal && (
              <Proposal
                proposal={proposal}
                en={en}
                base={file.source}
                stale={dirty || proposal.revision !== file.revision}
                apply={() =>
                  leaveReview(() => {
                    edit(proposal.source)
                    open('audit')
                  })
                }
                dismiss={() =>
                  requestConfirmation({
                    title: en ? 'Discard this proposal?' : 'Descartar esta proposta?',
                    description: en
                      ? 'The coauthor proposal will be deleted. Your manuscript stays unchanged.'
                      : 'A proposta do coautor será excluída. O manuscrito será mantido.',
                    confirmLabel: en ? 'Discard proposal' : 'Descartar proposta',
                    onConfirm: () => review(true),
                  })
                }
              />
            )}
            <nav
              aria-label={en ? 'Gamebook tools' : 'Etapas do livro-jogo'}
              className="flex flex-wrap items-center gap-1 border-b pb-3"
            >
              {(Object.keys(tabs) as Panel[]).map((i) => {
                const { label, tip, icon: Icon } = tabs[i]
                return (
                  <Button
                    size="sm"
                    key={i}
                    variant={i === tab ? 'default' : 'ghost'}
                    aria-current={i === tab ? 'page' : undefined}
                    title={tip}
                    disabled={i !== 'writing' && (!story || (!source && i !== 'plot'))}
                    onClick={() => {
                      if (i !== tab)
                        leaveReview(() => {
                          setRoute([])
                          open(i)
                        })
                    }}
                  >
                    <Icon />
                    {label}
                  </Button>
                )
              })}
            </nav>
            {tab !== 'writing' && <p className="text-sm text-muted-foreground">{tabs[tab].tip}</p>}
            {tab !== 'writing' && !report && !failure && (
              <p role="status">{en ? 'Exploring routes…' : 'Explorando rotas…'}</p>
            )}
            {failure && <p role="alert">{failure}</p>}
            {tab === 'writing' && (
              <>
                <div className="flex flex-wrap items-center gap-1 text-sm">
                  <h2 className="mr-auto font-serif text-xl font-semibold">
                    {!visual
                      ? 'Ghost Script'
                      : !source || (story?.scenes.length === 1 && active !== '-')
                        ? en
                          ? 'Write your first scene'
                          : 'Escreva a primeira cena'
                        : active === '-'
                          ? en
                            ? 'World and rules'
                            : 'Universo e regras'
                          : en
                            ? 'Edit scene'
                            : 'Editar cena'}
                  </h2>
                  {!visual && (
                    <Button variant="outline" size="sm" onClick={() => toggle(true)}>
                      {en ? 'Visual editor' : 'Editor visual'}
                    </Button>
                  )}
                  {passage && story && story.scenes.length > 1 && (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => map(passage)}>
                        {en ? 'View on map' : 'Ver no mapa'}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => manage(passage)}>
                        {en ? 'Review scene' : 'Revisar cena'}
                      </Button>
                    </>
                  )}
                  {!!(source || undo || redo) && (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={!undo}
                        aria-label={en ? 'Undo' : 'Desfazer'}
                        title={en ? 'Undo' : 'Desfazer'}
                        onClick={undo}
                      >
                        <Undo2 />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={!redo}
                        aria-label={en ? 'Redo' : 'Refazer'}
                        title={en ? 'Redo' : 'Refazer'}
                        onClick={redo}
                      >
                        <Redo2 />
                      </Button>
                    </>
                  )}
                </div>
                {message && source && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm text-destructive"
                  >
                    {message}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => jump(Number(message.match(/\d+/)?.[0] ?? 1))}
                    >
                      {en ? 'Show line in script' : 'Ver linha no código'}
                    </Button>
                  </div>
                )}
                {visual ? (
                  <PassageEditor
                    bookId={id}
                    images={bookImages(bundle)}
                    {...{ story, source: workingSource, empty: !source, edit, en, active, select }}
                    examples={() => show('examples')}
                    play={() => play([])}
                  />
                ) : (
                  <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_16rem]">
                    <Textarea
                      ref={editor}
                      spellCheck={false}
                      aria-label={en ? 'Ghost Script source' : 'Fonte Ghost Script'}
                      className="min-h-[52vh] field-sizing-fixed font-mono text-sm leading-6"
                      placeholder={
                        en
                          ? 'Start with a passage or load the example.'
                          : 'Crie uma passagem ou abra o exemplo.'
                      }
                      value={source}
                      onChange={(e) => edit(e.target.value)}
                    />
                    <Assistant
                      {...{ source, story: source ? story : undefined, edit, bundle, en }}
                    />
                  </div>
                )}
                {!visual && (
                  <details>
                    <summary className="cursor-pointer">
                      {en ? 'Language guide' : 'Guia da linguagem'}
                    </summary>
                    <div className="my-3 space-y-2 text-sm">
                      <p>
                        {en
                          ? 'Each passage starts with :: followed by its unique ID and title.'
                          : 'Cada passagem começa com :: seguido do ID e do título. A primeira é o início.'}
                      </p>
                      <p>
                        {en
                          ? 'Use + for a repeatable choice, * for a single use, and @finish for an ending. A fourth field, in double quotes, adds Markdown before the next scene.'
                          : 'Use + para uma escolha repetível, * para uso único e @finish para encerrar. A seta aponta para o ID do destino. Após a primeira barra vem a condição e após a segunda vêm os efeitos. Depois da terceira, use aspas duplas para a nota de chegada em Markdown.'}
                      </p>
                      <p>{en ? 'Minimal example' : 'Exemplo sem variáveis'}</p>
                      <pre className="whitespace-pre-wrap rounded-lg bg-muted p-3">
                        {templates.classic}
                      </pre>
                      <p>{en ? 'With conditions and effects' : 'Com condições e efeitos'}</p>
                      <pre className="whitespace-pre-wrap rounded-lg bg-muted p-3">{example}</pre>
                    </div>
                  </details>
                )}
              </>
            )}
            {story && report && (
              <>
                {tab === 'plot' && (
                  <Plot
                    {...{
                      dirty,
                      story,
                      source: workingSource,
                      bundle,
                      report,
                      edit,
                      en,
                      ask,
                      play,
                      jump,
                      write,
                    }}
                  />
                )}
                {tab === 'map' && (
                  <MapView
                    tree={tree}
                    setTree={setTree}
                    bookId={id}
                    {...{
                      active,
                      select,
                      source,
                      edit,
                      report,
                      story,
                      write,
                      manage,
                      en,
                      jump,
                      play,
                    }}
                  />
                )}
                {tab === 'management' && (
                  <Management
                    bookId={id}
                    syncVersion={syncVersion}
                    editing={pendingReview}
                    mark={markReview}
                    leave={leaveReview}
                    revision={file.revision}
                    {...{ url, story, report, en, active, select, play, write, map, dirty }}
                  />
                )}
                {tab === 'play' && (
                  <Lab
                    bookId={id}
                    {...{ story, route, en, dirty, ask, write }}
                    initialSeed={seed}
                    record={(line) => {
                      edit(insertTest(source, line))
                      open('audit')
                    }}
                  />
                )}
                {tab === 'audit' && (
                  <div className="space-y-4">
                    <p>
                      {en
                        ? 'States · passages · choices · endings'
                        : 'Estados · passagens · escolhas · finais'}
                    </p>
                    <p className="font-serif text-2xl">
                      {report.states} · {Object.keys(report.routes).length}/{story.scenes.length} ·{' '}
                      {report.choices}/{report.choices + report.untested.length} ·{' '}
                      {report.endings.length}/{story.scenes.filter((s) => s.end).length}
                    </p>
                    <p>
                      {en ? 'Seed' : 'Semente'} {seed} ·{' '}
                      {report.truncated
                        ? en
                          ? 'Partial search'
                          : 'Busca parcial'
                        : en
                          ? 'Search completed'
                          : 'Busca concluída'}
                    </p>
                    <form
                      className="flex items-center gap-2"
                      onSubmit={(e) => {
                        e.preventDefault()
                        setSeed(Number(new FormData(e.currentTarget).get('seed')))
                        setRoute([])
                      }}
                    >
                      <Input
                        name="seed"
                        aria-label={en ? 'Seed' : 'Semente'}
                        type="number"
                        min={0}
                        max={4294967295}
                        defaultValue={seed}
                        required
                      />
                      <Button type="submit">{en ? 'Run with seed' : 'Testar com semente'}</Button>
                    </form>
                    <Regression
                      base={file.source}
                      {...{ source, en, seed }}
                      run={(path, n) => {
                        setSeed(n)
                        play(path)
                      }}
                    />
                    {report.contradictions.map((c) => (
                      <p key={c} className="text-destructive">
                        {en ? 'Contradictory condition' : 'Condição contraditória'} · {c}
                      </p>
                    ))}
                    {report.scenarios.map((s) => (
                      <p key={s.id}>
                        {s.ok ? '✓' : '×'} {s.id} · {s.actual} → {s.to}
                      </p>
                    ))}
                    {report.issues.map((i) => (
                      <div key={i.at + i.reason}>
                        <Button variant="outline" onClick={() => play(i.path)}>
                          {i.at} · {i.reason} ▶
                        </Button>
                        <Button variant="link" onClick={() => write(i.at)}>
                          {en ? 'Edit passage' : 'Editar passagem'}
                        </Button>
                      </div>
                    ))}
                    <p>
                      {en ? 'Unseen' : 'Não visitadas'} ·{' '}
                      {report.unseen.length
                        ? report.unseen.map((id) => (
                            <Button variant="link" key={id} onClick={() => map(id)}>
                              {id}
                            </Button>
                          ))
                        : '—'}
                    </p>
                    <p>
                      {en ? 'Untested choices, lines' : 'Escolhas sem teste, linhas'} ·{' '}
                      {report.untested.length
                        ? report.untested.map((line) => (
                            <Button variant="link" key={line} onClick={() => jump(line)}>
                              {line}
                            </Button>
                          ))
                        : '—'}
                    </p>
                  </div>
                )}
                {tab === 'publish' &&
                  (report.truncated ||
                    report.issues.length > 0 ||
                    report.unseen.length > 0 ||
                    report.untested.length > 0 ||
                    report.scenarios.some((test) => !test.ok)) && (
                    <div className="rounded-xl border p-3 text-sm" role="status">
                      {en
                        ? 'Check coverage and test results before publishing.'
                        : 'Confira a cobertura e os testes antes de publicar.'}
                      <Button variant="link" onClick={() => open('audit')}>
                        {en ? 'See audit' : 'Ver auditoria'}
                      </Button>
                    </div>
                  )}
                {tab === 'publish' && (
                  <Publication
                    openLayout={openLayout}
                    artScope={artScope}
                    select={chooseScope}
                    {...{ bundle, source, story, edit, en, report, busy, request }}
                  />
                )}
              </>
            )}
          </>
        )
      )}
    </div>
  )
}
