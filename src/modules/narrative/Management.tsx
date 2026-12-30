import { useEffect, useState } from 'react'
import { SceneProse } from './SceneProse'
import { Button, Input, Textarea, ScrollArea } from '@/components'
import {
  type Board,
  type Story,
  type Report,
  type Stage,
  stages,
  words,
} from '../../../narrative/index'
import { GuidedSelect } from './Help'

type Props = {
  bookId: string
  syncVersion: number
  editing: boolean
  mark: (v: boolean) => void
  leave: (proceed: () => void) => void
  url: string
  revision: string
  story: Story
  report: Report
  en: boolean
  active: string
  select: (id: string) => void
  play: (path: number[]) => void
  write: (id: string) => void
  map: (id: string) => void
  dirty: boolean
}
export function Management({
  bookId,
  syncVersion,
  editing,
  mark,
  leave,
  url,
  revision,
  story,
  report,
  en,
  active,
  select,
  play,
  write,
  map,
  dirty,
}: Props) {
  const [board, load] = useState<Board>()
  const [error, warn] = useState('')
  const [query, search] = useState('')
  const [filter, show] = useState('-')
  const [act, group] = useState('-')
  const [refresh, reload] = useState(0)

  const [saving, busy] = useState(false)
  const conflict = en
    ? 'Saved data changed. Reopen the book and compare revisions.'
    : 'Os dados salvos mudaram. Reabra a obra para comparar versões.'
  useEffect(() => {
    if (dirty || editing || saving) return
    const abort = new AbortController()
    fetch(url + '?board', { signal: abort.signal })
      .then(async (res) => {
        const data = await res.json()
        if (!res.ok) throw Error(data.error)
        if (data.revision !== revision) throw Error(conflict)
        if (!abort.signal.aborted) {
          load(data.board)
          warn('')
        }
      })
      .catch((e) => {
        if (!abort.signal.aborted) warn(String(e))
      })
    return () => abort.abort()
  }, [url, revision, dirty, refresh, conflict, syncVersion, editing, saving])
  const { scenes } = story
  const selected = scenes.find((s) => s.id === active) ?? scenes[0]
  const labels: Record<Stage, string> = en
    ? { draft: 'Draft', review: 'In review', approved: 'Approved' }
    : { draft: 'Rascunho', review: 'Em revisão', approved: 'Aprovada' }
  const options = stages.map((value) => ({ value, label: labels[value] }))
  const issues = new Set(report.issues.map((i) => i.at)),
    unseen = new Set(report.unseen),
    untested = new Set(report.untested)
  const acts = new Map<string, { count: number; approved: number }>()
  const rows = scenes.map((scene) => {
    const { id } = scene
    const info = board && Object.hasOwn(board.items, id) ? board.items[id] : undefined
    const count = words(scene)
    const stage = info?.stale ? 'stale' : (info?.stage ?? 'draft')
    const problems = [
      !count ? 'empty' : '',
      issues.has(id) ? 'issue' : '',
      unseen.has(id) ? 'unseen' : '',
      scene.choices.some((c) => untested.has(c.line)) ? 'untested' : '',
    ].filter(Boolean)
    const key = scene.act ?? ''
    const progress = acts.get(key) ?? { count: 0, approved: 0 }
    progress.count++
    if (stage === 'approved') progress.approved++
    acts.set(key, progress)
    return { scene, stage, count, problems, info }
  })
  const hasActs = acts.size > 1 || !acts.has('')
  const showActs = hasActs || act !== '-'
  const approved = rows.filter((s) => s.stage === 'approved').length
  const current = rows.find((r) => r.scene === selected)!
  const titles: Record<string, string> = {
    ...labels,
    stale: en ? 'Changed since review' : 'Alterada após revisão',
    empty: en ? 'No prose' : 'Sem prosa',
    unseen: en ? 'Unseen' : 'Não visitada',
    issue: en ? 'Audit issue' : 'Alerta da auditoria',
    untested: en ? 'Untested choice' : 'Escolha sem teste',
  }
  const matches = rows.filter(
    ({ scene: s, stage, problems, info }) =>
      (act === '-' || s.act === act || (!s.act && act === '@none')) &&
      (filter === '-' || stage === filter || problems.includes(filter)) &&
      (!query ||
        [
          s.id,
          s.title,
          info?.note,
          ...s.choices.flatMap((c) => [c.label, c.note]),
          ...s.blocks.map((b) => b.text),
        ]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase())),
  )
  async function save(stage: Stage, note: string) {
    if (!board || dirty) return
    busy(true)
    try {
      const res = await fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision, version: board.version, id: selected.id, stage, note }),
      })
      if (res.status === 409) throw Error(conflict)
      const data = await res.json()
      if (!res.ok) throw Error(data.error)
      load(data)
      warn(data.gitWarning ?? '')
      mark(false)
    } catch (e) {
      warn(String(e))
    } finally {
      busy(false)
    }
  }
  return (
    <div className="space-y-4">
      <div className="space-y-2 rounded-xl border bg-muted/20 p-4">
        <h2 className="font-serif text-xl">{en ? 'Editorial progress' : 'Progresso editorial'}</h2>
        <p className="text-sm">
          {scenes.length} {en ? 'scenes' : 'cenas'} ·{' '}
          {rows.reduce((n, r) => n + r.count, 0).toLocaleString(en ? 'en' : 'pt-BR')}{' '}
          {en ? 'words' : 'palavras'} · {scenes.filter((s) => s.end).length}{' '}
          {scenes.filter((s) => s.end).length === 1
            ? en
              ? 'ending'
              : 'final'
            : en
              ? 'endings'
              : 'finais'}{' '}
          · {rows.filter((r) => r.problems.length).length} {en ? 'with alerts' : 'com alertas'}{' '}
          {report.truncated && (en ? '· Partial search' : '· Busca parcial')}
        </p>
        {board && !dirty && (
          <>
            <div className="flex items-center gap-3">
              <progress
                aria-label={en ? 'Approved scenes' : 'Cenas aprovadas'}
                className="min-w-0 flex-1 h-2 rounded-full overflow-hidden [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary [&::-moz-progress-bar]:bg-primary"
                value={approved}
                max={rows.length}
              />
              <span>
                {approved}/{rows.length} {en ? 'approved' : 'aprovadas'} ·{' '}
                {Math.floor((100 * approved) / rows.length)}%
              </span>
            </div>
            {hasActs && (
              <div className="flex flex-wrap gap-3 text-xs">
                {Array.from(acts, ([key, v]) => (
                  <span key={key}>
                    {key || (en ? 'No act' : 'Sem ato')} · {v.approved}/{v.count}
                  </span>
                ))}
              </div>
            )}
          </>
        )}
        {dirty && (
          <p role="status">
            {en
              ? 'Save the manuscript to see and update reviews.'
              : 'Salve o manuscrito para consultar e atualizar as revisões.'}
          </p>
        )}
      </div>
      {error && (
        <div role="alert">
          {error}{' '}
          <Button
            disabled={saving}
            onClick={() => {
              leave(() => reload(refresh + 1))
            }}
          >
            {en ? 'Reload reviews' : 'Recarregar revisões'}
          </Button>
        </div>
      )}
      <div
        className={'grid items-end gap-3 ' + (showActs ? '@2xl:grid-cols-3' : '@2xl:grid-cols-2')}
      >
        <label className="space-y-1 text-xs font-medium">
          {en ? 'Find a scene' : 'Buscar cena'}
          <Input
            aria-label={en ? 'Search reviews' : 'Buscar nas revisões'}
            placeholder={en ? 'Title, text, ID or note' : 'Título, texto, ID ou nota'}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {showActs && (
          <GuidedSelect
            ariaLabel={en ? 'Act' : 'Ato'}
            help={en ? 'Limit the list by act.' : 'Filtre a lista sem perder a cena selecionada.'}
            value={act}
            onValueChange={group}
            options={[
              { value: '-', label: en ? 'All acts' : 'Todos os atos' },
              ...Array.from(acts.keys(), (key) => ({
                value: key || '@none',
                label: key || (en ? 'No act' : 'Sem ato'),
              })),
            ]}
          />
        )}
        <GuidedSelect
          ariaLabel={en ? 'Review filter' : 'Filtro de revisão'}
          help={
            en
              ? 'Coverage depends on the audit seed and budget.'
              : 'A cobertura depende da semente e do limite da auditoria. Uma cena não visitada ainda pode ser alcançável.'
          }
          value={filter}
          onValueChange={show}
          options={[
            { value: '-', label: en ? 'All scenes' : 'Todas as cenas' },
            ...Object.entries(titles)
              .slice(board && !dirty ? 0 : 4)
              .map(([value, label]) => ({ value, label })),
          ]}
        />
      </div>
      <div className="grid items-start gap-4 @2xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <ScrollArea className="max-h-56 @2xl:max-h-[32rem] rounded-xl border p-2">
          <p className="p-2 text-xs text-muted-foreground">
            {matches.length} / {rows.length}
          </p>
          {!matches.length && (
            <p className="text-sm p-2">
              {en ? 'No scenes match the filters.' : 'Nenhuma cena corresponde aos filtros.'}
            </p>
          )}
          {matches.map(({ scene: s, count, stage, problems }) => (
            <button
              key={s.id}
              disabled={saving}
              aria-pressed={s === selected}
              className="block w-full rounded-md p-2 text-left text-sm break-words hover:bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              onClick={() => {
                if (s !== selected) leave(() => select(s.id))
              }}
            >
              <span className="font-medium">{s.title}</span>
              <span className="block text-xs opacity-80">
                {[
                  count + (en ? ' words' : ' palavras'),
                  board && !dirty ? titles[stage] : '',
                  ...problems.map((p) => titles[p]),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </button>
          ))}
        </ScrollArea>
        <div className="min-w-0 space-y-3 rounded-xl border p-4">
          <h3 className="break-words font-serif font-semibold text-xl">{selected.title}</h3>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => leave(() => write(selected.id))}>
              {en ? 'Edit scene' : 'Editar cena'}
            </Button>
            <Button size="sm" variant="outline" onClick={() => leave(() => map(selected.id))}>
              {en ? 'View on map' : 'Ver no mapa'}
            </Button>
            {Object.hasOwn(report.routes, selected.id) && (
              <Button size="sm" onClick={() => leave(() => play(report.routes[selected.id]))}>
                {en ? 'Play to here' : 'Jogar até aqui'}
              </Button>
            )}
          </div>
          {report.issues
            .filter((i) => i.at === selected.id)
            .map((i) => (
              <Button key={i.reason} variant="link" onClick={() => leave(() => play(i.path))}>
                ▶ {i.reason}
              </Button>
            ))}
          <details>
            <summary className="cursor-pointer">
              {en ? 'Read all variants' : 'Ler todas as variantes'}
            </summary>
            <ScrollArea className="max-h-64">
              {selected.choices.map(
                (choice, i) =>
                  choice.note && (
                    <div key={i} className="mb-4">
                      <strong>{choice.label}</strong>
                      <SceneProse bookId={bookId} en={en} text="" arrival={choice.note} />
                    </div>
                  ),
              )}
              <SceneProse
                bookId={bookId}
                en={en}
                className="font-serif"
                text={selected.blocks.map((b) => b.text).join('\n')}
              />
            </ScrollArea>
          </details>
          {board && !dirty && (
            <ReviewForm
              key={selected.id + board.version}
              {...{ options, en, mark, save, saving, editing }}
              info={current.info}
            />
          )}
        </div>
      </div>
    </div>
  )
}
function ReviewForm({
  options,
  en,
  mark,
  save,
  saving,
  editing,
  info,
}: {
  options: { label: string; value: Stage }[]
  en: boolean
  mark: (v: boolean) => void
  save: (stage: Stage, note: string) => void
  saving: boolean
  editing: boolean
  info?: Board['items'][string]
}) {
  const [stage, set] = useState<Stage>(info?.stale ? 'review' : (info?.stage ?? 'draft'))
  const [note, type] = useState(info?.note ?? '')
  return (
    <div className="space-y-3">
      {info?.stale && (
        <p role="status">
          {en
            ? 'Changed since review. Check this scene again.'
            : 'Alterada após revisão. Confira a cena novamente.'}
        </p>
      )}
      <fieldset disabled={saving} className="space-y-3">
        <GuidedSelect
          ariaLabel={en ? 'Editorial stage' : 'Etapa editorial'}
          value={stage}
          onValueChange={(v) => {
            set(v as Stage)
            mark(true)
          }}
          options={options}
          help={
            en
              ? 'Human approval covers this scene. Retest connected scenes separately.'
              : 'Aprovação humana desta cena. Confira também as cenas conectadas. A revisão não altera o texto do leitor.'
          }
        />
        <label className="block">
          {en ? 'Editorial note' : 'Nota editorial'}
          <Textarea
            value={note}
            maxLength={4000}
            onChange={(e) => {
              type(e.target.value)
              mark(true)
            }}
          />
        </label>
        <Button disabled={saving || (!editing && !info?.stale)} onClick={() => save(stage, note)}>
          {en ? 'Save review' : 'Salvar revisão'}
        </Button>
      </fieldset>
      {info && (
        <p className="text-xs text-muted-foreground">
          {en ? 'Last saved' : 'Última revisão salva'} ·{' '}
          {new Date(info.updatedAt).toLocaleString(en ? 'en' : 'pt-BR')}
        </p>
      )}
    </div>
  )
}
