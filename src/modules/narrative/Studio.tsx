import { useManuscript } from '../agent/ManuscriptContext'
import { bookImages } from './book-images'
import { Versions, type VersionPage } from './Versions'
import { Management } from './Management'
import { StoryExamples, StudioGuide, studioSections, type Panel } from './StudioGuide'
import { useStoryConfirmation } from './useStoryConfirmation'
import { CommandMenu } from '@ghost/ui/base'
import {
  MapPin,
  ClipboardCheck,
  CircleHelp,
  CheckCircle2,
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
import { RouteAudit } from './RouteAudit'
import { PassageEditor } from './PassageEditor'
import { Publication } from './Publication'
import { Plot } from './Plot'
import { useAudit } from './useAudit'
import { MapView, type MapMode } from './MapView'
import { templates } from '../../../narrative/presets'
import { useLayoutEffect, useEffect, useMemo, useState, useRef } from 'react'
import { AppDialog, Button, Textarea, AppSelect } from '@/components'
import type { BookBundle } from '@/types/book'
import { compile, insertTest, newPassage } from '../../../narrative/index'
import { example } from '../../../narrative/example'
import { download, useNarrative } from './useNarrative'
import { Assistant } from './Assistant'
import { Lab } from './Lab'

export function Studio({
  rememberScene,
  sceneTarget,
  openThreads,
  openLayout,
  focus,
  agentBusy,
  bundle,
  en,
  close,
  ask,
}: {
  rememberScene?: (target: { book: string; id: string }) => void
  sceneTarget?: string
  openThreads: () => void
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
  const session = useNarrative(id, title, agentBusy, pendingReview, en)
  const {
    file,
    retry,
    url,
    proposal,
    accept,
    syncVersion,
    undo,
    redo,
    drafts,
    restored,
    editingProposal,
    source,
    edit,
    request,
    error,
    busy,
  } = session
  const [artScope, chooseScope] = useState('-')
  const [visual, toggle] = useState(true)
  const [active, select] = useState(sceneTarget ?? '')
  const [tab, open] = useState<Panel>('writing')
  const [plotView, setPlotView] = useState<'plan' | 'memory' | 'rules'>('plan')
  const [mapMode, setMapMode] = useState<MapMode>('local')
  const { requestConfirmation, confirmation } = useStoryConfirmation()
  const [versionPage, versions] = useState<VersionPage>()
  const [dialog, show] = useState<'guide' | 'examples' | 'coauthor'>()
  const toolbar = useRef<HTMLElement>(null)
  useEffect(() => {
    const header = toolbar.current
    if (!header) return
    const resize = new ResizeObserver(() => {
      header.parentElement?.style.setProperty('--studio-header', header.offsetHeight + 'px')
    })
    resize.observe(header)
    return () => resize.disconnect()
  }, [])
  useLayoutEffect(() => {
    toolbar.current?.parentElement?.scrollIntoView({ block: 'start' })
  }, [tab])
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
  function loadDraft(text: string, proposalId?: string) {
    select('')
    session.preview(text, proposalId)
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
  function disabled(i: Panel) {
    return i !== 'writing' && (!story || (!source && i !== 'plot'))
  }
  function navigate(i: Panel) {
    if (i !== tab)
      leaveReview(() => {
        setRoute([])
        open(i)
      })
  }
  const dirty = source !== file?.source
  const passage =
    (tab === 'writing' && !!source && visual && active !== '-') ||
    tab === 'map' ||
    tab === 'management'
      ? (story?.scenes.find((s) => s.id === active) ?? story?.scenes[0])?.id
      : undefined
  useEffect(() => {
    if (source && passage && passage !== sceneTarget && !dirty)
      rememberScene?.({ book: id, id: passage })
  }, [rememberScene, source, passage, sceneTarget, dirty, id])
  const { register } = useManuscript()
  const automatic =
    !!file &&
    dirty &&
    !!source.trim() &&
    !!story &&
    visual &&
    !editingProposal &&
    !restored &&
    !pendingReview &&
    !proposal &&
    !error &&
    !agentBusy
  const saveRef = useRef(request)
  useLayoutEffect(() => {
    saveRef.current = request
  })
  useEffect(() => {
    if (!automatic || busy) return
    const timer = setTimeout(() => void saveRef.current('save'), 1500)
    return () => clearTimeout(timer)
  }, [automatic, busy, source, file])
  const waiting = dirty
    ? automatic || busy
      ? en
        ? 'Saving the story before sending…'
        : 'Aguardando salvar a história para enviar…'
      : en
        ? 'The coauthor reads the saved book. Save or revert your changes before sending.'
        : 'O coautor lê o livro salvo. Salve ou desfaça as alterações antes de enviar.'
    : undefined
  useLayoutEffect(() => {
    register({
      sections: source
        ? (story?.scenes.map(({ id, title }) => ({ id, title: title || id })) ?? [])
        : [],
      current: passage,
      review: proposal ? () => versions('proposal') : undefined,
      waiting,
    })
    return () => register(undefined)
  }, [register, story, source, passage, proposal, waiting])
  const tools = (
    <div className="scene-shortcuts flex flex-wrap items-center gap-1">
      {passage && story && story.scenes.length > 1 && (
        <>
          <Button
            size="sm"
            variant="ghost"
            title={en ? 'View on map' : 'Ver no mapa'}
            onClick={() => map(passage)}
          >
            <MapPin />
            <span className="sr-only">{en ? 'View on map' : 'Ver no mapa'}</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            title={en ? 'Review scene' : 'Revisar cena'}
            onClick={() => manage(passage)}
          >
            <ClipboardCheck />
            <span className="sr-only">{en ? 'Review scene' : 'Revisar cena'}</span>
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
  )
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's' || e.altKey || e.shiftKey) return
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return
      e.preventDefault()
      if (file && dirty && !busy && !editingProposal && !pendingReview) void request('save')
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [file, dirty, busy, editingProposal, pendingReview, request])
  const label = [
    en ? 'Gamebook' : 'Livro-jogo',
    tabs[tab].label,
    passage,
    pendingReview ? (en ? 'Unsaved review' : 'Revisão não salva') : null,
    dirty ? (en ? 'Unsaved changes' : 'Alterações não salvas') : null,
  ]
    .filter(Boolean)
    .join(' · ')
  useEffect(() => {
    focus(label)
    return () => focus('')
  }, [label, focus])
  return (
    <div className="@container min-w-0 space-y-4">
      {confirmation}
      <header
        ref={toolbar}
        className="game-toolbar flex flex-wrap items-center justify-between gap-2 bg-card sticky top-0 z-10 border-b py-1"
      >
        {close && (
          <Button variant="ghost" onClick={() => leaveReview(close)}>
            {en ? '← Overview' : '← Visão geral'}
          </Button>
        )}
        <h1 className="sr-only">{title}</h1>
        {file && (
          <nav aria-label={en ? 'Gamebook tools' : 'Etapas do livro-jogo'}>
            <div className="hidden @min-[42rem]:flex gap-1">
              {(Object.keys(tabs) as Panel[]).map((i) => {
                const { label, tip, icon: Icon } = tabs[i]
                return (
                  <Button
                    key={i}
                    size="sm"
                    variant="ghost"
                    title={tip}
                    aria-current={tab === i ? 'page' : undefined}
                    disabled={disabled(i)}
                    onClick={() => navigate(i)}
                    className={
                      'rounded-none border-x-0 border-t-0 border-b-2 h-10 px-2 ' +
                      (tab === i
                        ? 'border-primary font-semibold text-foreground bg-muted/50'
                        : 'border-transparent text-muted-foreground')
                    }
                  >
                    <Icon className="@max-[50rem]:hidden" />
                    {label}
                  </Button>
                )
              })}
            </div>
            <div className="@min-[42rem]:hidden">
              <AppSelect
                ariaLabel={en ? 'Gamebook tools' : 'Etapas do livro-jogo'}
                value={tab}
                onValueChange={(v) => navigate(v as Panel)}
                options={(Object.keys(tabs) as Panel[])
                  .filter((i) => !disabled(i))
                  .map((i) => ({ value: i, label: tabs[i].label }))}
              />
            </div>
          </nav>
        )}
        {file && (
          <div className="studio-actions flex flex-wrap items-center gap-1">
            <Button
              title={en ? 'Guide' : 'Guia'}
              size="sm"
              variant="ghost"
              onClick={() => show('guide')}
            >
              <CircleHelp />
              <span className="@max-[67rem]:sr-only">{en ? 'Guide' : 'Guia'}</span>
            </Button>
            <Button
              title={en ? 'Ask AI' : 'Pedir à IA'}
              size="sm"
              variant="ghost"
              onClick={() => show('coauthor')}
            >
              <Sparkles />
              <span className="@max-[67rem]:sr-only">{en ? 'Ask AI' : 'Pedir à IA'}</span>
            </Button>
            <Button
              title={en ? 'Versions' : 'Versões'}
              size="sm"
              variant="ghost"
              onClick={() => versions('history')}
            >
              <HistoryIcon />
              <span className="@max-[67rem]:sr-only">{en ? 'Versions' : 'Versões'}</span>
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
            {dirty && !busy && !restored && !editingProposal && (
              <span
                className="text-xs text-muted-foreground px-2 @max-[65rem]:sr-only"
                role="status"
              >
                {automatic
                  ? en
                    ? 'Auto-save pending'
                    : 'Salvando em breve'
                  : en
                    ? 'Unsaved changes'
                    : 'Alterações não salvas'}
              </span>
            )}
            {dirty || busy ? (
              <Button
                size="sm"
                disabled={busy || (editingProposal && pendingReview)}
                onClick={() => (editingProposal ? accept(true) : request('save'))}
              >
                {busy
                  ? en
                    ? 'Please wait…'
                    : 'Aguarde…'
                  : editingProposal
                    ? en
                      ? 'Accept and save'
                      : 'Aceitar e salvar'
                    : en
                      ? 'Save'
                      : 'Salvar'}
              </Button>
            ) : source ? (
              <span
                className="inline-flex items-center gap-1.5 border-l pl-3 ml-1 text-xs text-muted-foreground"
                role="status"
              >
                <CheckCircle2 className="size-4 text-emerald-700 dark:text-emerald-400" />
                {en ? 'Saved' : 'Salvo'}{file?.snapshotHash&&' · Git '+file.snapshotHash}
              </span>
            ) : null}
          </div>
        )}
      </header>
      {file?.gitWarning && <p role="alert" className="text-sm text-destructive">{file.gitWarning}</p>}
      {file && (drafts.length > 0 || (proposal && !editingProposal)) && (
        <div className="flex items-center flex-wrap gap-3 text-sm rounded-xl border bg-muted/30 px-4 py-2">
          {proposal && !editingProposal && (
            <>
              <span className="mr-auto">
                {proposal.source === file.source
                  ? en
                    ? 'The proposal is already in your book.'
                    : 'O texto da proposta já está no livro.'
                  : proposal.revision !== file.revision
                    ? en
                      ? 'The book changed since this proposal.'
                      : 'O livro mudou desde a proposta do coautor.'
                    : en
                      ? 'The coauthor suggested a change.'
                      : 'O coautor sugeriu uma alteração.'}
              </span>
              <Button size="sm" variant="outline" onClick={() => versions('proposal')}>
                {en ? 'Review proposal' : 'Revisar proposta'}
              </Button>
            </>
          )}
          {drafts.length > 0 && (
            <Button size="sm" variant="ghost" onClick={() => versions('recovery')}>
              <HistoryIcon />
              {en ? 'Compare unsaved copies' : 'Comparar cópias locais'} · {drafts.length}
            </Button>
          )}
        </div>
      )}
      {(restored || editingProposal) && dirty && file && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2 rounded-lg bg-muted px-4 py-2 text-sm"
        >
          <span className="mr-auto">
            {editingProposal
              ? en
                ? 'Editing the suggestion. Accept to save your changes and close it.'
                : 'Você está editando a sugestão do coautor. Ao aceitar, sua versão será salva e a proposta será encerrada.'
              : en
                ? 'You are viewing a copy. Save to update the book.'
                : 'Você está vendo uma cópia. Salve para substituir a versão atual do livro.'}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={busy || pendingReview}
            onClick={() =>
              requestConfirmation({
                title: en ? 'Return to the saved book?' : 'Voltar ao livro salvo?',
                description: en
                  ? 'This discards the changes now in the editor.'
                  : 'Você vai descartar as alterações abertas no editor. O livro salvo será mantido.',
                confirmLabel: en ? 'Discard changes' : 'Descartar alterações',
                destructive: true,
                onConfirm: () => loadDraft(file.source),
              })
            }
          >
            {en ? 'Return to saved book' : 'Voltar ao livro salvo'}
          </Button>
        </div>
      )}
      {(error || importError) && (
        <p role="alert" className="text-sm">
          {file
            ? error || importError
            : en
              ? 'Unable to open the book. Check the connection.'
              : 'Não foi possível abrir o livro. Confira a conexão com o servidor.'}
          {!file && (
            <Button variant="outline" size="sm" onClick={retry}>
              {en ? 'Try again' : 'Tentar novamente'}
            </Button>
          )}
        </p>
      )}
      {!file && !error && <p role="status">{en ? 'Loading manuscript…' : 'Abrindo manuscrito…'}</p>}
      {file && (
        <>
          {dialog === 'guide' && (
            <StudioGuide
              en={en}
              close={() => show(undefined)}
              tab={tab}
              disabled={disabled}
              go={(i) => {
                show(undefined)
                navigate(i)
              }}
              history={() => {
                show(undefined)
                versions('history')
              }}
              coauthor={() => show('coauthor')}
            />
          )}
          {dialog === 'examples' && (
            <StoryExamples en={en} close={() => show(undefined)} choose={loadDraft} />
          )}
          {dialog === 'coauthor' && (
            <AppDialog
              open
              onOpenChange={(v) => {
                if (!v) show(undefined)
              }}
              title={en ? 'Ask the coauthor' : 'Pedir ajuda ao coautor'}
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
          {versionPage && (
            <Versions
              {...{ id, en, session, pendingReview, loadDraft, requestConfirmation }}
              page={versionPage}
              navigate={versions}
              close={() => versions(undefined)}
              writing={() => {
                select('')
                toggle(true)
                open('writing')
              }}
            />
          )}
          {tab !== 'writing' && tab !== 'map' && tab !== 'play' && tab !== 'plot' && (
            <div className="space-y-1">
              <h2 className="font-serif font-semibold text-2xl">
                {
                  {
                    audit: en ? 'Check the paths' : 'Verificar os caminhos',
                    management: en ? 'Review scenes' : 'Revisar as cenas',
                    publish: en ? 'Prepare an edition' : 'Preparar uma edição',
                  }[tab]
                }
              </h2>
              <p className="text-sm text-muted-foreground">{tabs[tab].tip}</p>
            </div>
          )}
          {tab !== 'writing' && !report && !failure && (
            <p role="status">{en ? 'Exploring routes…' : 'Explorando rotas…'}</p>
          )}
          {failure && <p role="alert">{failure}</p>}
          {tab === 'writing' && (
            <>
              {!visual && (
                <div className="flex items-center gap-2">
                  <h2 className="mr-auto font-serif text-xl">
                    {en ? 'Script editor' : 'Editor de código'}
                  </h2>
                  <Button variant="outline" size="sm" onClick={() => toggle(true)}>
                    {en ? 'Visual editor' : 'Editor visual'}
                  </Button>
                  {tools}
                </div>
              )}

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
                  tools={tools}
                  bookId={id}
                  images={bookImages(bundle)}
                  {...{ story, source: workingSource, empty: !source, edit, en, active, select }}
                  examples={() => show('examples')}
                  play={play}
                  seed={seed}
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
                  <Assistant {...{ source, story: source ? story : undefined, edit, bundle, en }} />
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
                        ? 'Use + for a repeatable choice, * for a single use, and @finish for an ending. A fourth field, in double quotes, adds Markdown before the next scene. The fifth field accepts mark-used with * or effects-once with +.'
                        : 'Use + para uma escolha repetível, * para uso único e @finish para encerrar. A seta aponta para o ID do destino. Após a primeira barra vem a condição e após a segunda vêm os efeitos. Depois da terceira, use aspas duplas para a nota de chegada em Markdown. O quinto campo aceita mark-used com * para manter a opção desativada ou effects-once com + para repetir a escolha sem repetir seus efeitos.'}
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
                  view={plotView}
                  change={setPlotView}
                  openThreads={openThreads}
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
                  mode={mapMode}
                  setMode={setMapMode}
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
                <RouteAudit
                  base={file.source}
                  {...{ source, story, report, en, seed, setSeed, play, write, map, jump }}
                />
              )}
              {tab === 'publish' &&
                (report.truncated ||
                  report.issues.length > 0 ||
                  report.contradictions.length > 0 ||
                  story.scenes.some((s) => !s.blocks.some((b) => b.text.trim())) ||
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
                  {...{ bundle, source, story, edit, en, busy, request }}
                />
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
