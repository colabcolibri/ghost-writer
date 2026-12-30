import { ChoiceAvailability, type Availability } from './ChoiceAvailability'
import { formatExit } from '../../../narrative/authoring'
import { GuidedSelect } from './Help'
import { useState } from 'react'
import { Button, Input, Textarea } from '@/components'
import type { BookBundle } from '@/types/book'
import type { Story } from '../../../narrative/index'

export function Assistant({
  source,
  edit,
  story,
  bundle,
  en,
}: {
  source: string
  edit: (s: string) => void
  story?: Story
  bundle: BookBundle
  en: boolean
}) {
  const [mode, change] = useState('scene')
  const [transition, transitionTo] = useState('jump')
  const [local, setLocal] = useState(false)
  const [repeat, setRepeat] = useState(false)
  const [availability, setAvailability] = useState<Availability>({ once: false })
  const [from, select] = useState('')
  const [to, target] = useState('')
  const [manualId, name] = useState('')
  const [label, title] = useState('')
  const [condition, when] = useState('')
  const [effects, action] = useState('')
  const [text, write] = useState('')
  const modes = en
    ? ['Passage', 'Choice', 'Variable', 'Plot', 'Milestone', 'Event']
    : ['Passagem', 'Escolha', 'Variável', 'Plot', 'Marco', 'Evento']
  const scenes = story?.scenes.map((s) => ({ label: s.title, value: s.id })) ?? []
  const origin = story?.scenes.find((s) => s.id === from) ?? story?.scenes[0]
  const dest = scenes.find((s) => s.value === to)?.value ?? scenes[0]?.value ?? ''
  const [variable, pick] = useState('')
  const vars = Object.keys(story?.initial ?? {})
  const ref = vars.includes(variable) ? variable : vars[0]
  const isChoice = mode === 'choice',
    isScene = mode === 'scene',
    isEvent = mode === 'event'
  const generated = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  const key =
    manualId ||
    (isScene && generated ? (/^[a-z]/.test(generated) ? generated : 's_' + generated) : '')
  const needsKey = mode !== 'plot' && !isChoice
  const needsTitle = !isEvent && mode !== 'var'
  const valid =
    !(isScene && scenes.some((s) => s.value === key)) &&
    (!needsKey || /^[A-Za-z][\w.-]*$/.test(key)) &&
    (!needsTitle || label.trim()) &&
    (!(isChoice || mode === 'goal') || dest) &&
    (mode !== 'var' || effects.trim()) &&
    (!isEvent || (condition && effects))
  function add() {
    let next = source
    if (isChoice && origin && story) {
      const lines = source.split('\n')
      const end = story.scenes[story.scenes.indexOf(origin) + 1]?.line ?? lines.length + 1
      const part = lines.slice(origin.line, end - 1).filter((l) => l.trim() !== '@finish')
      lines.splice(
        origin.line,
        end - 1 - origin.line,
        ...part,
        formatExit({
          ...availability,
          label,
          to: transition === 'return' ? '@return' : dest,
          call: transition === 'call',
          when: condition,
          effects,
        }),
      )
      next = lines.join('\n')
    } else if (isScene)
      next =
        (source.trimEnd() ? source.trimEnd() + '\n\n' : '') +
        ':: ' +
        key +
        ' | ' +
        label +
        '\n' +
        text.replace(/^(\s*)(?=@|::|[+*] )/gm, '$1\\') +
        '\n@finish'
    else {
      const header =
        mode === 'var'
          ? (effects.trim().startsWith('[') ? '@set ' : local ? '@local ' : '@var ') +
            key +
            ' = ' +
            effects
          : mode === 'goal'
            ? '@goal ' + key + ' | ' + dest + ' | ' + label
            : isEvent
              ? (repeat ? '@every ' : '@event ') + key + ' | ' + condition + ' | ' + effects
              : '@plot ' + label
      const at = source.search(/^\s*::/m)
      next =
        at < 0
          ? source.trimEnd() + '\n' + header + '\n'
          : source.slice(0, at).trimEnd() + '\n' + header + '\n' + source.slice(at)
    }
    edit(next.trimStart())
    name('')
    title('')
    action('')
    when('')
    write('')
  }
  return (
    <aside className="space-y-3 rounded-lg border p-4 text-sm">
      <GuidedSelect
        help={
          en
            ? 'Choose what to create. Start with two passages, then connect them with a choice.'
            : 'Comece criando duas passagens. Depois use Escolha para ligar uma à outra. Use Marco para conferir se uma rota cumpre o enredo.'
        }
        ariaLabel={en ? 'Insert' : 'Inserir'}
        options={['scene', 'choice', 'var', 'plot', 'goal', 'event'].map((value, i) => ({
          value,
          label: modes[i],
        }))}
        value={mode}
        onValueChange={(v) => {
          change(v)
          action('')
          when('')
        }}
      />
      {needsKey && (
        <Input
          placeholder={key || 'ID'}
          aria-label="ID"
          value={manualId}
          onChange={(e) => name(e.target.value)}
        />
      )}
      {isChoice && (
        <ChoiceAvailability
          value={availability}
          change={setAvailability}
          effects={effects}
          en={en}
        />
      )}
      {isChoice && origin && (
        <GuidedSelect
          help={
            en ? 'Where the reader sees the choice.' : 'A passagem em que o leitor verá a escolha.'
          }
          ariaLabel={en ? 'From' : 'Origem'}
          options={scenes}
          value={origin.id}
          onValueChange={select}
        />
      )}
      {needsTitle && (
        <Input
          placeholder={en ? 'Title or label' : 'Título ou texto'}
          value={label}
          onChange={(e) => title(e.target.value)}
        />
      )}
      {isScene && (
        <>
          {!!bundle.meta.chapters.length && (
            <GuidedSelect
              help={
                en
                  ? 'Copy text into this passage without changing the chapter.'
                  : 'Copia o texto para esta passagem. O capítulo original fica intacto.'
              }
              ariaLabel={en ? 'Copy chapter' : 'Copiar capítulo'}
              options={[
                { value: '-', label: en ? 'Copy chapter' : 'Copiar capítulo' },
                ...bundle.meta.chapters.map((c) => ({ value: c.id, label: c.title })),
              ]}
              value="-"
              onValueChange={(id) => {
                if (id !== '-') write(bundle.chaptersContent[id] ?? '')
              }}
            />
          )}
          <Textarea
            rows={6}
            placeholder={en ? 'Prose' : 'Prosa'}
            value={text}
            onChange={(e) => write(e.target.value)}
          />
          <div className="flex flex-wrap gap-1">
            {bundle.characters.slice(0, 12).map((c) => (
              <Button size="sm" variant="ghost" key={c.id} onClick={() => write(text + c.name)}>
                {c.name}
              </Button>
            ))}
          </div>
        </>
      )}
      {isEvent && (
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} />
          {en ? 'Every arrival' : 'A cada chegada'}
        </label>
      )}
      {mode === 'var' && (
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={local} onChange={(e) => setLocal(e.target.checked)} />
          {en ? 'Local to each call' : 'Local a cada chamada'}
        </label>
      )}
      {isChoice && (
        <GuidedSelect
          help={
            en
              ? 'Jump, remember a return point or return to it.'
              : 'Ir para segue o caminho. Chamar guarda o ponto de volta. Retornar retoma o ponto guardado.'
          }
          ariaLabel={en ? 'Transition' : 'Transição'}
          value={transition}
          onValueChange={transitionTo}
          options={[
            { value: 'jump', label: en ? 'Go to' : 'Ir para' },
            { value: 'call', label: en ? 'Call passage' : 'Chamar passagem' },
            { value: 'return', label: en ? 'Return to caller' : 'Retornar à origem' },
          ]}
        />
      )}
      {((isChoice && transition !== 'return') || mode === 'goal') &&
        (dest ? (
          <GuidedSelect
            help={
              en
                ? 'Where the choice leads or which passage meets a milestone.'
                : 'Passagem que o leitor alcança ou que satisfaz o marco do enredo.'
            }
            ariaLabel={en ? 'To' : 'Destino'}
            options={scenes}
            value={dest}
            onValueChange={target}
          />
        ) : (
          <p>{en ? 'Compile a passage first' : 'Compile uma passagem primeiro'}</p>
        ))}
      {(isChoice || isEvent) && (
        <>
          {ref && story && (
            <div className="space-y-2">
              <GuidedSelect
                help={
                  en
                    ? 'Select a value to use in conditions or effects.'
                    : 'Selecione um valor da história para montar uma condição ou alterar o estado do leitor.'
                }
                ariaLabel={en ? 'Variable' : 'Variável'}
                options={vars.map((value) => ({ value, label: value }))}
                value={ref}
                onValueChange={pick}
              />
              <div className="flex flex-wrap gap-1">
                {(typeof story.initial[ref] === 'boolean'
                  ? ['', '!']
                  : typeof story.initial[ref] === 'number'
                    ? [' == ', ' >= ', ' < ']
                    : Array.isArray(story.initial[ref])
                      ? [' has ', ' lacks ']
                      : [' == ', ' != ']
                ).map((op) => (
                  <Button
                    key={op}
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      when(
                        condition +
                          (condition ? ' && ' : '') +
                          (op.trim() === op ? op + ref : ref + op),
                      )
                    }
                  >
                    {op || '✓'}
                  </Button>
                ))}
                {[' = ', ' += ', ' -= ']
                  .slice(
                    0,
                    typeof story.initial[ref] === 'number' || Array.isArray(story.initial[ref])
                      ? 3
                      : 1,
                  )
                  .map((op) => (
                    <Button
                      variant="secondary"
                      size="sm"
                      key={op}
                      onClick={() => action(effects + (effects ? '; ' : '') + ref + op)}
                    >
                      {op}
                    </Button>
                  ))}
              </div>
            </div>
          )}
          <Input
            placeholder={en ? 'Condition' : 'Condição'}
            value={condition}
            onChange={(e) => when(e.target.value)}
          />
        </>
      )}
      {(isChoice || isEvent || mode === 'var') && (
        <Input
          placeholder={mode === 'var' ? '0, false, "..."' : en ? 'Effects' : 'Efeitos'}
          value={effects}
          onChange={(e) => action(e.target.value)}
        />
      )}
      {isScene && scenes.some((s) => s.value === key) && (
        <p role="alert">{en ? 'Choose a unique ID' : 'Escolha um ID diferente'}</p>
      )}
      <Button disabled={!valid} onClick={add}>
        {en ? 'Insert' : 'Inserir'}
      </Button>
    </aside>
  )
}
