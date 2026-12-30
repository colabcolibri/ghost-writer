import { proseSpans } from '../../narrative/prose.ts'
import { printBlocks } from '../../narrative/print-layout.ts'
import type { Effect, Guard, Story } from '../../narrative/runtime.ts'

export function escape(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

function rule(guard: Guard) {
  return guard
    .map((group) =>
      group.map((t) => t.id + ' ' + t.op + ' ' + (t.ref ?? JSON.stringify(t.value))).join(' e '),
    )
    .join(' ou ')
}

function apply(story: Story, effects: Effect[]) {
  return effects
    .map((e) => {
      if (Array.isArray(story.initial[e.id]) && e.op !== '=')
        return (
          (e.op === '+=' ? 'adicione ' : 'remova ') +
          JSON.stringify(e.ref ?? e.value) +
          (e.op === '+=' ? ' em ' : ' de ') +
          e.id
        )
      const verb = e.op === '=' ? 'defina' : e.op === '+=' ? 'aumente' : 'reduza'
      const value = e.die ? 'resultado de 1d' + e.die : (e.ref ?? JSON.stringify(e.value))
      return verb + ' ' + e.id + (e.op === '=' ? ' como ' : ' em ') + value
    })
    .join(', ')
}

function plain(text: string) {
  return printBlocks(text)
    .map((b) =>
      b.code
        ? b.text
        : proseSpans(b.text)
            .map((s) => s.text)
            .join(''),
    )
    .join('\n')
}

export function printBook(story: Story, title: string) {
  const numbers = new Map(story.scenes.map((s, i) => [s.id, i + 1]))
  const sheet = Object.entries(story.initial)
    .map(
      ([id, v]) =>
        (story.locals?.includes(id) ? 'Local · ' : '') +
        id +
        ' = ' +
        JSON.stringify(v) +
        '    __________',
    )
    .join('\n')
  const events = story.events
    .map(
      (e) =>
        (e.repeat ? '↻ ' : '□ ') +
        e.id +
        ' · Se ' +
        rule(e.when) +
        ', ' +
        apply(story, e.effects) +
        '.',
    )
    .join('\n')
  const chapters = story.scenes
    .map((s, i) => {
      const text = s.blocks
        .map((b) => {
          const conditions = b.guards.map(rule).join(' e ')
          return (conditions && b.text ? '[Se ' + conditions + '] ' : '') + b.text
        })
        .join('\n')
        .trim()
        .replace(/{{([\w.-]+)}}/g, '[valor de $1]')
      const choices = s.choices.map((c) => {
        const when = rule(c.when)
        return (
          (c.once ? '□ ' : '• ') +
          (when ? 'Se ' + when + ', ' : '') +
          c.label +
          ' → ' +
          (c.to === '@return'
            ? 'retorne à última seção anotada e restaure os valores locais, sem repetir a entrada'
            : c.call
              ? 'anote a seção ' +
                (i + 1) +
                ' e os valores locais, reinicie os locais e vá para ' +
                numbers.get(c.to)
              : numbers.get(c.to)) +
          (c.effects.length
            ? ' (' + (c.effectsOnce ? 'só na primeira vez, ' : '') + apply(story, c.effects) + ')'
            : '') +
          (c.note ? ' · Ao chegar, leia antes do texto: ' + plain(c.note) : '')
        )
      })
      return (
        '<section><h2>' +
        (i + 1) +
        ' · ' +
        escape(s.title) +
        '</h2><article>' +
        [apply(story, s.effects), ...plain(text).split('\n'), ...choices, s.end ? '◆ Fim' : '']
          .filter(Boolean)
          .map((line) => '<p>' + escape(line) + '</p>')
          .join('') +
        '</article></section>'
      )
    })
    .join('')
  return (
    '<button onclick="print()">Imprimir / PDF</button><h1>' +
    escape(title) +
    '</h1><p>Comece em 1. Siga a seta para a próxima seção. Antes de avançar, aplique as mudanças da escolha. Risque as opções com □ após usá-las. Em cada chegada, aplique as instruções de entrada e confira os eventos em ordem até que nenhum novo evento aconteça. Cada evento □ vale uma vez na partida. Eventos ↻ podem ocorrer uma vez por chegada.</p><article>' +
    escape(sheet + '\n\n' + events) +
    '</article>' +
    chapters
  )
}
