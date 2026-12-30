import { explore } from './analysis.ts'
import type { Story, Effect } from './runtime.ts'

export type EditionOptions = { order: 'source' | 'shuffle'; seed: number; separate: boolean }
export const defaults: EditionOptions = { order: 'source', seed: 1, separate: false }
export type PaperSection = {
  number: number
  id: string
  text: string
  arrival?: string
  end: boolean
  links: { label: string; to: number }[]
}

export function paperEdition(story: Story, opts: EditionOptions = defaults) {
  if (
    !opts ||
    !['source', 'shuffle'].includes(opts.order) ||
    typeof opts.separate !== 'boolean' ||
    !Number.isInteger(opts.seed) ||
    opts.seed < 0 ||
    opts.seed > 4294967295
  )
    throw Error('Opções de impressão inválidas.')
  const dice = (effects: Effect[]) => effects.some((e) => e.die)
  if (
    story.events.some((e) => dice(e.effects)) ||
    story.scenes.some((s) => dice(s.effects) || s.choices.some((c) => dice(c.effects)))
  )
    throw Error(
      'A história usa dados. Substitua as rolagens por escolhas ou use a prova com ficha.',
    )
  const nodes: PaperSection[] = []
  let size = 0
  function reserve(chars: number) {
    size += chars
    if (size > 2500000)
      throw Error('Texto expandido acima de 2,5 milhões de caracteres. Reduza as variações.')
  }
  // Milestones are editorial and do not change the reader's choices.
  const report = explore({ ...story, goals: [], expectations: [], scenarios: [] }, 3000, 1, {
    visit(i, { scene, text, arrival }) {
      reserve(text.length + (arrival?.length ?? 0))
      nodes.push({ number: i, id: scene.id, text, arrival, end: scene.end, links: [] })
    },
    connect(from, to, label) {
      reserve(label.length)
      nodes[from].links.push({ to, label })
    },
  })
  if (report.truncated)
    throw Error(
      'A edição excede 3.000 seções ou 30.000 caminhos. Limite os contadores e ciclos ou use a prova com ficha.',
    )
  if (report.issues.length)
    throw Error(
      report.issues[0].at + ' · ' + report.issues[0].reason + '. Revise a rota na auditoria.',
    )
  const rank = new Map(story.scenes.map((s, i) => [s.id, i]))
  nodes.sort((a, b) => rank.get(a.id)! - rank.get(b.id)!)
  if (opts.order === 'shuffle') {
    let seed = opts.seed
    for (let i = nodes.length - 1; i > 1; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const j = 1 + Math.floor((seed / 4294967296) * i)
      ;[nodes[i], nodes[j]] = [nodes[j], nodes[i]]
    }
  }
  const numbers = new Map(nodes.map((s, i) => [s.number, i + 1]))
  const sections = nodes.map((s, i) => ({
    ...s,
    number: i + 1,
    links: s.links.map((l) => ({ ...l, to: numbers.get(l.to)! })),
  }))
  return { sections, unseen: report.unseen, untested: report.untested }
}
