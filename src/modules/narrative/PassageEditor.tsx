import { ChoiceAvailability, availabilityLabel } from './ChoiceAvailability'
import './scene-editor.css'
import { createPortal } from 'react-dom'
import { useContext } from 'react'
import { SceneHost } from './SceneDock'
import { InitialValue } from './InitialValue'
import { ChoiceRules, VariableForm } from './ChoiceRules'
import type { Story } from '../../../narrative/index'
import { SceneTest } from './SceneTest'
import { SceneList } from './SceneList'
import { useStoryConfirmation } from './useStoryConfirmation'
import { ArrowLeft, ArrowRight, GitFork, Settings2, ChevronDown } from 'lucide-react'
import { AddChoice, PassageTools } from './PassageTools'
import { GuidedSelect, Help } from './Help'
import { useEffect, useState, useRef } from 'react'
import { MarkdownField } from './MarkdownField'
import { Button, Input } from '@/components'
import {
  movePassage,
  proseGroups,
  readExit,
  formatExit,
  sections,
  replaceRegion,
  type Exit,
} from '../../../narrative/authoring'
import { splitFields } from '../../../narrative/fields'

import { RuleMenu, rules, RuleHint, groups } from './RuleMenu'

function Field({
  value,
  commit,
  label,
}: {
  value: string
  commit: (s: string) => void
  label: string
}) {
  const [buffer, set] = useState(value)
  useEffect(() => set(value), [value])
  return (
    <Input
      aria-label={label}
      placeholder={label}
      className="min-w-32 flex-1 text-foreground"
      value={buffer}
      onChange={(e) => set(e.target.value)}
      onBlur={() => {
        if (value !== buffer) commit(buffer)
      }}
    />
  )
}

export function PassageEditor({
  tools,
  images,
  bookId,
  story,
  source,
  empty,
  examples,
  play,
  seed,
  edit,
  en,
  active,
  select,
}: {
  tools: React.ReactNode
  images: string[]
  bookId: string
  story?: Story
  source: string
  empty: boolean
  examples: () => void
  seed: number
  play: (path: number[]) => void
  edit: (text: string) => void
  en: boolean
  active: string
  select: (id: string) => void
}) {
  const nodes = sections(source)
  const { requestConfirmation, confirmation } = useStoryConfirmation()
  const lastScene = useRef('')
  const host = useContext(SceneHost)
  const choices = useRef<HTMLDivElement>(null)
  const [panel, show] = useState<'text' | 'options'>('text')
  const advanced = panel === 'options'
  const top = useRef<HTMLDivElement>(null)
  function showChoices() {
    show('text')
    requestAnimationFrame(() => choices.current?.scrollIntoView({ block: 'start' }))
  }
  function change(next: typeof panel) {
    show(next)
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'start' }))
  }
  const proseField = useRef<HTMLTextAreaElement>(null)
  function visit(id: string) {
    if (id === '-' && current) lastScene.current = current.id
    show('text')
    select(id)
    requestAnimationFrame(() => {
      const field = proseField.current
      field?.focus({ preventScroll: true })
      top.current?.scrollIntoView({ block: 'start' })
    })
  }
  const lines = source.split(/\r?\n/)
  const current =
    !empty && active === '-' ? undefined : (nodes.find((n) => n.id === active) ?? nodes[0])
  const start = current ? current.start + 1 : 0
  const end = current?.end ?? nodes[0]?.start ?? lines.length
  const body = lines.slice(start, end)
  const titles = new Set<string>(),
    duplicates = new Set<string>()
  for (const n of nodes) {
    if (titles.has(n.title)) duplicates.add(n.title)
    titles.add(n.title)
  }
  const options = nodes.map((n) => ({
    label: duplicates.has(n.title) ? n.title + ' · ' + n.id : n.title || n.id,
    value: n.id,
  }))
  const exits = body.flatMap((line, i) => (/^[+*] /.test(line.trim()) ? [i] : []))
  function update(i: number, text: string) {
    edit(replaceRegion(source, start + i, start + i + 1, [text]))
  }
  function remove(i: number) {
    const next = body.filter((_, j) => j !== i)
    if (exits.length === 1 && exits.includes(i)) next.push('@finish')
    edit(replaceRegion(source, start, end, next))
  }
  const incoming =
    story?.scenes.filter(
      (scene) => scene.id !== current?.id && scene.choices.some((c) => c.to === current?.id),
    ) ?? []
  const prose = body.map((l, i) => ({ l, i })).filter(({ l }) => !/^(@|[+*] )/.test(l.trim()))
  const controls = body.flatMap((line, i) =>
    line.trim().startsWith('@') && line.trim() !== '@finish' ? [i] : [],
  )
  const plain = !controls.some((i) => /^@(if|end)\b/.test(body[i].trim()))
  const content = prose.map((p) => p.l.replace(/^(\s*)\\(?=@|::|[+*] )/, '$1')).join('\n')
  function write(value: string) {
    const next = body.filter((l) => /^(@|[+*] )/.test(l.trim()))
    edit(
      replaceRegion(source, start, end, [
        value.replace(/^([ \t]*)(?=@|::|[+*] )/gm, '$1\\'),
        ...next,
      ]),
    )
  }
  function rule(i: number) {
    const line = body[i].trimStart()
    const kind = line.split(/\s/)[0]
    if (!plain && ['@if', '@end'].includes(kind)) return null
    const fields = splitFields(line.slice(kind.length), '|')
    const name = line.match(/^@(?:var|set)\s+([\w.-]+)\s*=/)?.[1]
    const inputs = fields.map((field, k) => (
      <label key={k} className="flex-1 min-w-32 text-xs text-muted-foreground space-y-1">
        {fields.length > 1 && (
          <span className="block">{(!en && rules[kind]?.[k + 1]) || kind + ' ' + (k + 1)}</span>
        )}
        <Field
          label={(!en && rules[kind]?.[k + 1]) || kind + ' ' + (k + 1)}
          value={field}
          commit={(text) => {
            fields[k] = text
            update(i, kind + ' ' + fields.join(' | '))
          }}
        />
      </label>
    ))
    return (
      <div key={i} className="flex flex-wrap items-center gap-2 py-2">
        <span className="min-w-20 font-medium text-xs">
          {en ? kind : (rules[kind]?.[0] ?? kind)}
        </span>
        <RuleHint kind={kind} en={en} />
        {name && story && Object.hasOwn(story.initial, name) ? (
          <InitialValue
            key={name}
            id={name}
            en={en}
            value={story.initial[name]}
            commit={(v) => update(i, kind + ' ' + name + ' = ' + JSON.stringify(v))}
          >
            {inputs}
          </InitialValue>
        ) : (
          inputs
        )}
        <Button
          size="sm"
          variant="ghost"
          aria-label={en ? 'Remove rule' : 'Remover regra'}
          onClick={() =>
            requestConfirmation({
              title: en ? 'Remove this rule?' : 'Remover esta regra?',
              description: line,
              confirmLabel: en ? 'Remove rule' : 'Remover regra',
              destructive: false,
              onConfirm: () => remove(i),
            })
          }
        >
          ×
        </Button>
      </div>
    )
  }
  const ruleGroups: typeof groups = [
    groups[1],
    groups[0],
    groups[2],
    [groups[3][0], groups[3][1], [...groups[3][2], '@art', '@theme', '@lang']],
  ]
  const known = new Set(ruleGroups.flatMap((g) => g[2]))
  ruleGroups.push([
    'Testes e outras regras',
    'Tests and other rules',
    controls.map((i) => body[i].trim().split(/\s/)[0]).filter((k) => !known.has(k)),
  ])
  const outline = (
    <SceneList
      docked={!!host}
      nodes={nodes}
      story={story}
      active={current?.id}
      source={empty ? '' : source}
      select={visit}
      {...{ edit, en, examples }}
    />
  )
  return (
    <div className="scene-workspace">
      {confirmation}
      {host ? createPortal(outline, host) : outline}
      <div className="scene-sheet min-w-0 space-y-4">
        <div ref={top} className="scroll-mt-20 space-y-3">
          {current && !advanced && incoming.length > 0 && (
            <div className="scene-back">
              <div className="flex flex-wrap gap-2">
                {incoming.slice(0, 3).map((n) => (
                  <Button
                    key={n.id}
                    size="sm"
                    variant="ghost"
                    className="max-w-full"
                    onClick={() => visit(n.id)}
                  >
                    <ArrowLeft />
                    <span className="truncate">{(en ? 'From ' : 'Voltar para ') + n.title}</span>
                  </Button>
                ))}
                {incoming.length > 3 && (
                  <span className="text-sm text-muted-foreground">
                    +{incoming.length - 3} {en ? 'on the map' : 'no mapa'}
                  </span>
                )}
              </div>
            </div>
          )}
          <div className="scene-tools">
            {current ? (
              <>
                <div className="scene-meta mr-auto text-xs text-muted-foreground font-medium tracking-wide uppercase">
                  {current === nodes[0]
                    ? en
                      ? 'Opening scene'
                      : 'Cena de abertura'
                    : (en ? 'Scene ' : 'Cena ') + (nodes.indexOf(current) + 1)}{' '}
                  · {content.trim() ? content.trim().split(/\s+/).length : 0}{' '}
                  {en ? 'words' : 'palavras'}
                </div>
                {!empty && (
                  <Button size="sm" variant="ghost" onClick={showChoices}>
                    <GitFork />
                    {en ? 'Choices' : 'Escolhas'} · {exits.length}
                  </Button>
                )}
                {!empty && (
                  <Button
                    variant={advanced ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => change(advanced ? 'text' : 'options')}
                    aria-pressed={advanced}
                    title={en ? 'Scene settings' : 'Opções da cena'}
                  >
                    {advanced ? (
                      <>
                        <ArrowLeft />
                        {en ? 'Return to writing' : 'Voltar ao texto'}
                      </>
                    ) : (
                      <>
                        <Settings2 />
                        <span className="sr-only">{en ? 'Scene settings' : 'Opções da cena'}</span>
                      </>
                    )}
                  </Button>
                )}
                {tools}
                {story && !empty && (
                  <SceneTest key={current.id} {...{ story, en, seed, play, id: current.id }} />
                )}
              </>
            ) : (
              <>
                <h2 className="mr-auto font-serif text-xl font-semibold">
                  {en ? 'World and rules' : 'Universo e regras'}
                </h2>
                {tools}
              </>
            )}
          </div>
        </div>
        {current && (
          <>
            <label className="block text-sm font-medium">
              <span className="sr-only">{en ? 'Scene title' : 'Título da cena'}</span>
              <Input
                className="scene-title font-serif"
                placeholder={en ? 'Give your scene a title' : 'Dê um título à cena'}
                value={
                  empty
                    ? ''
                    : (lines[current.start].match(/^\s*::\s*[\w.-]+\s*\| ?(.*)$/)?.[1] ??
                      current.title)
                }
                onChange={(e) =>
                  edit(
                    replaceRegion(source, current.start, start, [
                      ':: ' + current.id + ' | ' + e.target.value,
                    ]),
                  )
                }
              />
            </label>
            {panel === 'text' && (
              <>
                <div className="sr-only focus-within:not-sr-only">
                  <label
                    htmlFor={plain ? 'scene-prose' : undefined}
                    className="text-sm font-medium"
                  >
                    {en ? 'Scene text' : 'Texto da cena'}
                  </label>
                  <Help
                    label={en ? 'Scene text' : 'Texto da cena'}
                    text={
                      en
                        ? 'Write the narrative and dialogue here. The choices appear after the text.'
                        : 'Este é o texto que o leitor vai ler antes de escolher um caminho. Escreva a narrativa e os diálogos aqui.'
                    }
                  />
                </div>
                {plain ? (
                  <MarkdownField
                    scene={current}
                    key={current.id}
                    id="scene-prose"
                    field={proseField}
                    label={en ? 'Scene text' : 'Texto da cena'}
                    {...{ en, bookId, images }}
                    placeholder={
                      en
                        ? 'Write what the reader sees, hears or feels…'
                        : 'Escreva aqui o que o leitor vê, ouve ou sente…'
                    }
                    value={content}
                    onChange={write}
                  />
                ) : (
                  proseGroups(body).map((g, j, groups) => {
                    if (g.kind === 'text')
                      return (
                        <MarkdownField
                          scene={current}
                          key={current.id + ':' + j}
                          {...{ en, bookId, images }}
                          small
                          label={(en ? 'Text ' : 'Texto ') + j}
                          value={g.text}
                          onChange={(value) =>
                            edit(
                              replaceRegion(source, start + g.start, start + g.end, [
                                value.replace(/^([ \t]*)(?=@|::|[+*] )/gm, '$1\\'),
                              ]),
                            )
                          }
                        />
                      )
                    if (g.kind === 'end')
                      return (
                        <p key={j} className="text-muted-foreground text-xs">
                          {en ? 'End of variation' : 'Fim da variação'}
                        </p>
                      )
                    function unwrap() {
                      let depth = 1
                      for (const next of groups.slice(j + 1)) {
                        if (next.kind === 'if') depth++
                        else if (next.kind === 'end' && --depth === 0) {
                          const lines = body.filter(
                            (_, index) => index !== g.start && index !== next.start,
                          )
                          edit(replaceRegion(source, start, end, lines))
                          return
                        }
                      }
                    }
                    return (
                      <div
                        key={j}
                        className="flex items-center gap-2 rounded-lg border-l-4 bg-muted p-2"
                      >
                        <span className="text-sm">{en ? 'Show when' : 'Exibir se'}</span>
                        <Field
                          label={en ? 'Condition' : 'Condição'}
                          value={g.text}
                          commit={(text) => update(g.start, '@if ' + text)}
                        />
                        <Button size="sm" variant="ghost" onClick={unwrap}>
                          {en ? 'Always show' : 'Exibir sempre'}
                        </Button>
                      </div>
                    )
                  })
                )}
              </>
            )}
          </>
        )}
        {!current && source && (
          <div>
            <Button
              className="mb-3"
              size="sm"
              variant="outline"
              onClick={() =>
                visit(nodes.find((n) => n.id === lastScene.current)?.id ?? nodes[0]?.id ?? '')
              }
            >
              <ArrowLeft />
              {en ? 'Back to scenes' : 'Voltar às cenas'}
            </Button>
            <p className="text-sm text-muted-foreground">
              {en
                ? 'Optional. Add a variable such as key = false before using it.'
                : 'Opcional. Para guardar uma decisão, crie uma variável como chave = false. Depois use chave = true em Efeitos e chave em Condição. Para livros só com escolhas, pule esta etapa.'}
            </p>
          </div>
        )}
        {(advanced || !current) && (
          <>
            {current && (
              <h3 className="font-semibold">
                {en ? 'Scene rules and organization' : 'Regras e organização da cena'}
              </h3>
            )}
            {current ? (
              controls.map(rule)
            ) : (
              <>
                <VariableForm {...{ en, source, edit }} />
                <h3 className="font-semibold">
                  {en ? 'Initial values and book rules' : 'Valores iniciais e regras do livro'}
                </h3>
                {ruleGroups.map(([pt, english, types], group) => {
                  const list = controls.filter((i) => types.includes(body[i].trim().split(/\s/)[0]))
                  if (!list.length) return null
                  return (
                    <details
                      key={pt}
                      className="rounded-xl border px-4 py-3"
                      open={group === 0 || !story || undefined}
                    >
                      <summary className="font-medium cursor-pointer text-sm">
                        {en ? english : pt} · {list.length}
                      </summary>
                      <div className="mt-2 divide-y">{list.map(rule)}</div>
                    </details>
                  )
                })}
              </>
            )}
          </>
        )}
        {current && !advanced && (
          <div ref={choices} className="scene-choices space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="mr-auto text-base font-semibold">
                {exits.length
                  ? en
                    ? 'Reader choices'
                    : 'Escolhas do leitor'
                  : en
                    ? 'What happens next?'
                    : 'O que acontece depois?'}
              </h3>
              <AddChoice
                key={current.id}
                id={current.id}
                {...{ source, edit, en }}
                select={(id) => (id === current.id ? showChoices() : visit(id))}
                disabled={empty || !story}
              />
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {empty
                ? en
                  ? 'Start typing to unlock choices and play.'
                  : 'Comece a escrever para liberar as escolhas e o teste de leitura.'
                : !exits.length
                  ? en
                    ? 'Add a choice to continue the story. Leave this scene without choices to end this path.'
                    : 'Esta cena encerra o caminho. Adicione uma escolha para continuar a história.'
                  : exits.length === 1
                    ? en
                      ? 'Add another choice here to offer a different path.'
                      : 'Adicione outra escolha aqui para oferecer um caminho diferente.'
                    : en
                      ? 'Open a destination to write what happens next.'
                      : 'Abra o destino de cada escolha para escrever o que acontece depois.'}
            </p>
          </div>
        )}
        {current &&
          !advanced &&
          exits.map((i, j) => {
            const c = readExit(body[i])
            function patch(change: Partial<Exit>) {
              update(i, formatExit({ ...c, ...change }))
            }
            return (
              <div
                key={current.id + ':' + i}
                className="scene-path min-w-0 rounded-xl border overflow-hidden"
              >
                <div className="flex items-center gap-3 px-4 py-3">
                  <span className="rounded-full bg-primary/10 text-primary size-7 shrink-0 grid place-items-center text-xs font-semibold">
                    {j + 1}
                  </span>
                  <div className="flex-1 min-w-0 [overflow-wrap:anywhere]">
                    <p className="font-medium text-sm">{c.label}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      →{' '}
                      {c.to === '@return'
                        ? en
                          ? 'Return'
                          : 'Retorno'
                        : (options.find((o) => o.value === c.to)?.label ?? c.to)}
                      {c.note && (en ? ' · Note' : ' · Nota')}
                      {' · ' + availabilityLabel(c, en)}
                      {c.when && (en ? ' · Conditional' : ' · Condicional')}
                      {c.effectsOnce &&
                        (en ? ' · One-time effects' : ' · Efeitos só no primeiro uso')}
                    </p>
                  </div>
                  {c.to !== '@return' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!nodes.some((n) => n.id === c.to)}
                      onClick={() => visit(c.to)}
                    >
                      {story?.scenes.find((s) => s.id === c.to)?.blocks.some((b) => b.text.trim())
                        ? en
                          ? 'Open scene'
                          : 'Abrir cena'
                        : en
                          ? 'Write scene'
                          : 'Escrever cena'}
                      <ArrowRight />
                    </Button>
                  )}
                </div>
                <details className="px-4 py-2 space-y-3 border-t">
                  <summary className="cursor-pointer text-xs font-medium flex gap-2 items-center">
                    <ChevronDown className="size-4" />
                    {en ? 'Edit choice, destination and rules' : 'Editar escolha, destino e regras'}
                  </summary>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium">
                      {en ? 'Choice text' : 'Texto da escolha'}
                    </span>
                    <Field
                      label={en ? 'Choice' : 'Escolha'}
                      value={c.label}
                      commit={(label) => patch({ label })}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={en ? 'Delete choice' : 'Excluir escolha'}
                      onClick={() =>
                        requestConfirmation({
                          title: en ? 'Delete this choice?' : 'Excluir esta escolha?',
                          description:
                            '“' +
                            c.label +
                            '” · ' +
                            (en
                              ? 'The destination scene will remain in the book.'
                              : 'A cena de destino continuará no livro.'),
                          confirmLabel: en ? 'Delete choice' : 'Excluir escolha',
                          destructive: false,
                          onConfirm: () => remove(i),
                        })
                      }
                    >
                      ×
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="min-w-0 flex-1 basis-44">
                      <GuidedSelect
                        help={
                          en
                            ? 'Where this choice leads. Return resumes the most recent call.'
                            : 'Escolha a passagem que vem depois. Retornar volta à origem da última chamada. Para voltar a um lugar fixo, selecione a passagem pelo nome.'
                        }
                        ariaLabel={en ? 'Target' : 'Destino'}
                        value={c.to}
                        options={[
                          ...options,
                          { value: '@return', label: en ? 'Return' : 'Retornar' },
                        ]}
                        onValueChange={(to) => patch({ to, call: to !== '@return' && c.call })}
                      />
                    </div>
                  </div>
                  <ChoiceAvailability value={c} change={patch} effects={c.effects} en={en} />
                  <details
                    className="rounded-lg bg-muted/40 px-3 py-2"
                    open={c.note ? true : undefined}
                  >
                    <summary className="cursor-pointer text-sm font-medium">
                      {en ? 'Arrival note (optional)' : 'Nota de chegada (opcional)'}
                    </summary>
                    <p className="my-2 text-sm text-muted-foreground">
                      {en
                        ? 'Only readers who choose this path see the note before the next scene. Clear the text to remove it.'
                        : 'Só quem fizer esta escolha verá o cartão antes do texto da próxima cena. Apague o conteúdo para remover a nota.'}
                    </p>
                    <MarkdownField
                      scene={current}
                      small
                      arrival
                      {...{ en, bookId, images }}
                      label={(en ? 'Arrival note ' : 'Nota de chegada ') + (j + 1)}
                      placeholder={
                        en
                          ? 'What can readers learn from this decision?'
                          : 'Que aprendizado essa decisão traz?'
                      }
                      value={c.note ?? ''}
                      onChange={(note) => patch({ note })}
                    />
                  </details>
                  <details open={!!(c.call || c.effects || c.when) || undefined}>
                    <summary className="cursor-pointer text-xs text-muted-foreground">
                      {en ? 'Choice rules (optional)' : 'Retorno, condições e efeitos'}
                    </summary>
                    <div className="mt-3 space-y-3">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        {c.to !== '@return' && (
                          <label>
                            <input
                              type="checkbox"
                              checked={c.call}
                              onChange={() => patch({ call: !c.call })}
                            />{' '}
                            {en
                              ? 'Remember where to return'
                              : 'Guardar a origem para voltar depois'}
                          </label>
                        )}
                        {c.to !== '@return' && (
                          <Help
                            label={
                              en
                                ? 'Remember where to return'
                                : 'Guardar a origem para voltar depois'
                            }
                            text={
                              en
                                ? 'Remember this passage for Return.'
                                : 'Guarda a passagem atual. No destino, crie uma escolha com Retornar para voltar ao ponto de origem. Útil em lojas e conversas.'
                            }
                          />
                        )}
                      </div>
                      {story && (
                        <ChoiceRules
                          key={current.id}
                          {...{ en, source, story, edit, line: start + i + 1 }}
                        />
                      )}
                      <details open={!!(c.when || c.effects) || undefined}>
                        <summary className="cursor-pointer text-sm">
                          {en ? 'Conditions and effects' : 'Condições e efeitos'}
                        </summary>
                        <p className="my-2 text-xs text-muted-foreground">
                          {en
                            ? 'The condition controls availability. Separate effects with semicolons or commas, e.g. coins -= 2, ticket = true.'
                            : 'Condição define quando a escolha aparece, por exemplo moedas >= 2. Separe efeitos com ponto e vírgula ou vírgula, por exemplo moedas -= 2, bilhete = true. Declare as variáveis em Universo e regras.'}
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <Field
                            label={en ? 'Condition' : 'Condição'}
                            value={c.when}
                            commit={(when) => patch({ when })}
                          />
                          <Field
                            label={en ? 'Effects' : 'Efeitos'}
                            value={c.effects}
                            commit={(effects) => patch({ effects })}
                          />
                        </div>
                      </details>
                    </div>
                  </details>
                </details>
              </div>
            )
          })}
        {current
          ? !empty && (
              <div className="space-y-3">
                {advanced && (
                  <div className="space-y-3 rounded-xl border p-3">
                    <div className="flex flex-wrap items-center gap-1 text-muted-foreground text-xs">
                      <span className="mr-auto">
                        {current === nodes[0] ? (en ? 'Start · ' : 'Início · ') : ''}
                        {en ? 'Scene ID' : 'Identificador'} · {current.id}
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={current === nodes[0]}
                        onClick={() => {
                          select(current.id)
                          edit(movePassage(source, current.id, -1))
                        }}
                      >
                        {en ? 'Move up' : 'Subir'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={current === nodes.at(-1)}
                        onClick={() => {
                          select(current.id)
                          edit(movePassage(source, current.id, 1))
                        }}
                      >
                        {en ? 'Move down' : 'Descer'}
                      </Button>
                      <Help
                        label={en ? 'Order' : 'Ordem'}
                        text={
                          en
                            ? 'The first passage starts the book. Moving changes print numbering and may change inherited acts.'
                            : 'A primeira passagem inicia a leitura. A ordem define a numeração padrão no papel. Mover preserva as escolhas, mas pode mudar o início e o ato herdado. Confira no mapa.'
                        }
                      />
                    </div>
                    <PassageTools
                      key={current.id}
                      id={current.id}
                      {...{ source, edit, en }}
                      select={visit}
                    />
                    <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                      <Button
                        variant="outline"
                        onClick={() =>
                          edit(
                            replaceRegion(source, start, start, [
                              '@act ' + (en ? 'New act' : 'Novo ato'),
                            ]),
                          )
                        }
                      >
                        {en ? 'Start act' : 'Iniciar ato'}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          const at =
                            start + (exits[0] ?? body.findIndex((l) => l.trim() === '@finish'))
                          const index = at < start ? end : at
                          edit(replaceRegion(source, index, index, ['@if ', '', '@end']))
                        }}
                      >
                        {en ? 'Add variation' : 'Adicionar variação'}
                      </Button>

                      <Button
                        variant="outline"
                        onClick={() => edit(replaceRegion(source, start, start, ['@do ']))}
                      >
                        {en ? 'Entry effects' : 'Efeitos de entrada'}
                      </Button>
                      <Help
                        label={en ? 'Advanced' : 'Avançado'}
                        text={
                          en
                            ? 'Group passages by act, reveal conditional text or change variables on arrival.'
                            : 'Iniciar ato agrupa esta passagem e as seguintes no mapa. Variação mostra texto sob uma condição. Efeitos de entrada alteram valores sempre que o leitor chega.'
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            )
          : source && (
              <>
                <h3 className="text-sm font-semibold">{en ? 'More rules' : 'Outras regras'}</h3>
                <RuleMenu
                  en={en}
                  insert={(kind) =>
                    edit(
                      replaceRegion(source, end, end, [
                        kind + ' ' + ' | '.repeat((rules[kind]?.length ?? 2) - 2),
                      ]),
                    )
                  }
                />
              </>
            )}
      </div>
    </div>
  )
}
