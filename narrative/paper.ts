import { choiceMemory } from './choice-memory.ts'
import { compactSections } from './paper-sections.ts'
import { explore } from './analysis.ts'
import type { Story, Effect } from './runtime.ts'

const maxCharacters = 2500000
const textLimit =
  'O livro impresso ultrapassa 2,5 milhões de caracteres mesmo após agrupar trechos equivalentes. Use a prova com ficha ou a edição digital.'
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
  const states: PaperSection[] = []
  const strings = new Map<string, string>()
  let chars = 0
  function intern(value: string) {
    const existing = strings.get(value)
    if (existing !== undefined) return existing
    chars += value.length
    if (chars > maxCharacters) throw Error(textLimit)
    strings.set(value, value)
    return value
  }
  // Milestones are editorial and do not change the reader's choices.
  const report = explore({ ...story, goals: [], expectations: [], scenarios: [] }, 10000, 1, {
    choiceMemory: choiceMemory(story),
    maxDepth: 3000,
    visit(i, { scene, text, arrival }) {
      states.push({
        number: i,
        id: scene.id,
        text: intern(text),
        arrival: arrival && intern(arrival),
        end: scene.end,
        links: [],
      })
    },
    connect(from, to, label) {
      states[from].links.push({ to, label: intern(label) })
    },
  })
  if (report.truncated)
    throw Error(
      'A análise para impressão atingiu o limite de 10.000 estados, 100.000 caminhos ou 3.000 passos por rota. Limite os contadores e ciclos ou use a prova com ficha.',
    )
  if (report.issues.length)
    throw Error(
      report.issues[0].at + ' · ' + report.issues[0].reason + '. Revise a rota na auditoria.',
    )
  const nodes = compactSections(states)
  let length = 0,
    links = 0
  for (const section of nodes) {
    length += section.text.length + (section.arrival?.length ?? 0)
    links += section.links.length
    for (const link of section.links) length += link.label.length
  }
  if (nodes.length > 3000 || links > 30000)
    throw Error(
      'A edição excede 3.000 seções ou 30.000 caminhos. Use a prova com ficha ou a edição digital.',
    )
  if (length > maxCharacters) throw Error(textLimit)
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
  const counts = new Map<string, number>()
  for (const section of sections) counts.set(section.id, (counts.get(section.id) ?? 0) + 1)
  const variants = story.scenes
    .flatMap(({ id, title }) => {
      const count = counts.get(id) ?? 0
      return count > 1 ? [{ id, title, count }] : []
    })
    .sort((a, b) => b.count - a.count)
  return { sections, variants, unseen: report.unseen, untested: report.untested }
}
