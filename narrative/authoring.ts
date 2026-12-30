import { compile } from './compiler.ts'
import { splitFields } from './fields.ts'
export type Exit = {
  note?: string
  label: string
  to: string
  call: boolean
  once: boolean
  markUsed?: boolean
  effectsOnce?: boolean
  when: string
  effects: string
}
export function readExit(line: string): Exit {
  const [link, when = '', effects = '', rawNote, repeat] = splitFields(line.trim().slice(2), '|')
  const [, label, call, to] = link.match(/^(.*?)\s*->\s*(@call\s+)?([\w.-]+|@return)$/) ?? [
    '',
    link,
    '',
    '',
  ]
  // Keep the visual editor available while the script is incomplete.
  let note: string | undefined
  if (rawNote) {
    try {
      const parsed = JSON.parse(rawNote)
      note = typeof parsed === 'string' ? parsed : rawNote
    } catch {
      note = rawNote
    }
  }
  return {
    ...(repeat === 'mark-used' ? { markUsed: true } : {}),
    ...(repeat === 'effects-once' ? { effectsOnce: true } : {}),
    label,
    note,
    to,
    call: !!call,
    once: line.trim().startsWith('*'),
    when,
    effects,
  }
}
export function formatExit(c: Exit) {
  const repeat = c.once ? (c.markUsed ? 'mark-used' : '') : c.effectsOnce ? 'effects-once' : ''
  const fields = [c.when, c.effects, c.note ? JSON.stringify(c.note) : '', repeat]
  while (fields.length && !fields.at(-1)) fields.pop()
  return (
    (c.once ? '* ' : '+ ') +
    c.label +
    ' -> ' +
    (c.call ? '@call ' : '') +
    c.to +
    fields.map((field) => (field ? ' | ' + field : ' |')).join('')
  )
}
export function sections(source: string) {
  const lines = source.split(/\r?\n/)
  const nodes = lines.flatMap((line, index) => {
    const m = line.trim().match(/^::\s*([\w.-]+)\s*(?:\|\s*(.*))?$/)
    if (!m) return []
    return [{ start: index, id: m[1], title: m[2] ?? m[1] }]
  })
  return nodes.map((node, i) => ({ ...node, end: nodes[i + 1]?.start ?? lines.length }))
}
export function replaceRegion(source: string, start: number, end: number, region: string[]) {
  const lines = source.split(/\r?\n/)
  lines.splice(start, end - start, ...region)
  return lines.join(source.includes('\r\n') ? '\r\n' : '\n')
}

// Keep line spans so editing one variation cannot reorder other directives.
export function proseGroups(lines: string[]) {
  const groups: { start: number; end: number; kind: 'if' | 'end' | 'text'; text: string }[] = []
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i],
      line = raw.trim()
    if (/^@if\b/.test(line))
      groups.push({ start: i, end: i + 1, kind: 'if', text: line.slice(3).trim() })
    else if (line === '@end') groups.push({ start: i, end: i + 1, kind: 'end', text: '' })
    else if (!/^(@|[+*] )/.test(line)) {
      const text = raw.replace(/^(\s*)\\(?=@|::|[+*] )/, '$1')
      const prev = groups.at(-1)
      if (prev?.kind === 'text' && prev.end === i) {
        prev.text += '\n' + text
        prev.end++
      } else groups.push({ start: i, end: i + 1, kind: 'text', text })
    }
  }
  return groups
}

// Move entire sections. Choice destinations use IDs, not offsets in the manuscript.
export function movePassage(source: string, id: string, delta: 1 | -1) {
  const nodes = sections(source)
  const index = nodes.findIndex((n) => n.id === id)
  if (index < 0 || !nodes[index + delta]) return source
  const first = Math.min(index, index + delta)
  const a = nodes[first],
    b = nodes[first + 1]
  const parts = source.split(/\r?\n/)
  return replaceRegion(source, a.start, b.end, [
    ...parts.slice(b.start, b.end),
    ...parts.slice(a.start, a.end),
  ])
}

export function newPassage(source: string, title: string, copyId?: string) {
  const nodes = sections(source)
  const stem =
    title
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'scene'
  if (!title.trim() || /[|\r\n]/.test(title)) throw Error('Informe um título sem |')
  const ids = new Set(nodes.map((n) => n.id))
  let id = 'p_' + stem
  for (let n = 2; ids.has(id); n++) id = 'p_' + stem + '_' + n
  const copy = nodes.find((n) => n.id === copyId)
  if (copyId && !copy) throw Error('Passagem inexistente')
  const newline = source.includes('\r\n') ? '\r\n' : '\n'
  const body = copy ? source.split(/\r?\n/).slice(copy.start + 1, copy.end) : ['', '@finish']
  return {
    id,
    source: [...(source ? [source, ''] : []), ':: ' + id + ' | ' + title.trim(), ...body].join(
      newline,
    ),
  }
}
export function linkPassage(
  source: string,
  from: string,
  to: string,
  label: string,
  note?: string,
  availability: Pick<Exit, 'once' | 'markUsed' | 'effectsOnce'> = { once: false },
) {
  const node = sections(source).find((n) => n.id === from)
  if (!node || !label.trim() || /[|\r\n]/.test(label)) throw Error('Escolha inválida')
  const lines = source
    .split(/\r?\n/)
    .slice(node.start + 1, node.end)
    .filter((l) => l.trim() !== '@finish')
  let pos = lines.length
  while (pos && !lines[pos - 1].trim()) pos--
  lines.splice(
    pos,
    0,
    formatExit({
      label: label.trim(),
      note,
      to,
      when: '',
      effects: '',
      ...availability,
      call: false,
    }),
  )
  return replaceRegion(source, node.start + 1, node.end, lines)
}
export function deletePassage(source: string, id: string) {
  const nodes = sections(source)
  const node = nodes.find((n) => n.id === id)
  if (!node || node === nodes[0]) throw Error('Mova outra passagem para o início antes de excluir.')
  compile(source)
  const next = replaceRegion(source, node.start, node.end, [])
  compile(next)
  return next
}

// Test assertions read previously declared variables, so they belong at the end of the preamble.
export function insertTest(source: string, line: string) {
  const first = sections(source)[0]
  if (!first || !line.startsWith('@test ') || /[\r\n]/.test(line)) throw Error('Teste inválido')
  const next = replaceRegion(source, first.start, first.start, [line])
  compile(next)
  return next
}

// Planning edits are restricted to the preamble. Never rewrite prose, scene
// order, quoted strings, or references stored in the remaining directives.
export function setPlot(source: string, text: string) {
  const first = sections(source)[0]
  if (!first) throw Error('Adicione uma cena.')
  const previous = source.split(/\r?\n/).slice(0, first.start)
  const notes = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => '@plot ' + line)
  const next = replaceRegion(source, 0, first.start, [
    ...notes,
    ...previous.filter((line) => !line.trim().startsWith('@plot ')),
  ])
  compile(next)
  return next
}

function milestoneLine(source: string, id: string) {
  const lines = source.split(/\r?\n/)
  const index = lines.findIndex(
    (line) => line.trim().startsWith('@goal ') && splitFields(line.trim().slice(6), '|')[0] === id,
  )
  if (index < 0) throw Error('Marco inexistente.')
  return { index, condition: splitFields(lines[index].trim().slice(6), '|')[3] }
}

export function addMilestone(
  source: string,
  title: string,
  targets: string[],
  existingId?: string,
) {
  const story = compile(source)
  if (
    !title.trim() ||
    /[|\r\n]/.test(title) ||
    !targets.length ||
    targets.some((id) => !story.scenes.some((s) => s.id === id))
  )
    throw Error('Informe um título sem | e selecione ao menos uma cena.')
  const previous = existingId ? milestoneLine(source, existingId) : undefined
  const at = previous?.index ?? story.scenes[0].line - 1
  const ids = new Set(story.goals.map((g) => g.id))
  let i = 1
  while (ids.has('m' + i)) i++
  const next = replaceRegion(source, at, previous ? at + 1 : at, [
    '@goal ' +
      (existingId || 'm' + i) +
      ' | ' +
      [...new Set(targets)].join(',') +
      ' | ' +
      title.trim() +
      (previous?.condition ? ' | ' + previous.condition : ''),
  ])
  compile(next)
  return next
}

export function removeMilestone(source: string, id: string) {
  const { index } = milestoneLine(source, id)
  const next = replaceRegion(source, index, index + 1, [])
  compile(next)
  return next
}

export type ContinuityCheck = { target: string; guard: string; reason: string; reference?: string }

export function readCheck(source: string, line: number) {
  const raw = source.split(/\r?\n/)[line - 1]?.trim()
  if (!raw?.startsWith('@expect ')) throw Error('Regra inexistente.')
  const [target, guard, reason, reference] = splitFields(raw.slice(8), '|')
  return { target, guard, reason, reference }
}

export function changeCheck(source: string, check: ContinuityCheck | null, line?: number) {
  const story = compile(source)
  if (line !== undefined && !story.expectations.some((rule) => rule.line === line))
    throw Error('Regra inexistente.')
  if (!check && !line) throw Error('Informe uma regra.')
  const at = (line ?? story.scenes[0].line) - 1
  const lines: string[] = []
  if (check) {
    const { target, guard, reason, reference } = check
    const values = [target, guard, reason, ...(reference ? [reference] : [])]
    if (values.some((v) => !v.trim() || /[\r\n]/.test(v) || splitFields(v, '|').length !== 1))
      throw Error('Preencha os campos sem usar uma barra vertical como separador.')
    lines.push('@expect ' + values.map((v) => v.trim()).join(' | '))
  }
  const next = replaceRegion(source, at, at + (line ? 1 : 0), lines)
  compile(next)
  return next
}
