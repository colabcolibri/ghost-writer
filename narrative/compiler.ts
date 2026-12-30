import { parseCondition } from './conditions.ts'
import { splitFields } from './fields.ts'
import type { Story, Value, Scene, Guard, Effect } from './runtime.ts'
const name = /^[A-Za-z][\w.-]*$/
export function compile(source: string): Story {
  const book: Story = {
    version: 1,
    expectations: [],
    stats: [],
    scenarios: [],
    initial: {},
    plot: [],
    events: [],
    goals: [],
    scenes: [],
  }
  let act: string | undefined
  const ids = new Set<string>()
  let line = 0,
    scene: Scene | undefined
  const guards: Guard[] = []
  function fail(reason: string): never {
    throw Error('L' + line + ' · ' + reason)
  }
  function id(s: string) {
    if (!name.test(s)) fail('ID inválido: ' + s)
    return s
  }
  function variable(key: string) {
    if (!Object.hasOwn(book.initial, key)) fail('Variável desconhecida: ' + key)
    return book.initial[key]
  }
  function literal(raw: string, collection = false): Value {
    try {
      const v = JSON.parse(raw)
      if (collection && Array.isArray(v) && v.every((item) => typeof item === 'string'))
        return [...new Set<string>(v)]
      if (typeof v === 'boolean' || typeof v === 'string' || Number.isFinite(v)) return v
    } catch {}
    return fail('Valor inválido: ' + raw)
  }
  function typed(key: string, raw: string, numeric: boolean, op?: string) {
    const v = raw.startsWith('$')
      ? variable(raw.slice(1))
      : literal(raw, Array.isArray(variable(key)))
    if (Array.isArray(variable(key)) && ['has', 'lacks', '+=', '-='].includes(op ?? '')) {
      if (typeof v !== 'string') fail('Item inválido: ' + key)
      return v
    }
    if (op === 'has' || op === 'lacks') fail('Esperava uma coleção: ' + key)
    if (typeof variable(key) !== typeof v || (numeric && typeof v !== 'number'))
      fail('Tipo incompatível: ' + key)
    return v
  }
  function guard(raw = ''): Guard {
    return parseCondition(
      raw,
      (part) => {
        const m = part.trim().match(/^(!?)([\w.-]+)(?:\s*(==|!=|>=|<=|>|<|has\b|lacks\b)\s*(.+))?$/)
        if (!m || (m[1] && m[3])) return fail('Condição inválida: ' + part)
        const [, neg, key, op, val] = m
        return {
          id: key,
          ref: val?.startsWith('$') ? val.slice(1) : undefined,
          op: op || '==',
          value: typed(
            key,
            val || (neg ? 'false' : 'true'),
            !!op && !['==', '!='].includes(op),
            op,
          ),
        }
      },
      fail,
    )
  }
  function effects(raw = ''): Effect[] {
    if (!raw) return []
    return splitFields(raw, 'effects').map((part) => {
      if (!part) return fail('Efeito vazio. Confira os separadores entre as atribuições.')
      const m = part.trim().match(/^([\w.-]+?)\s*(=|\+=|-=)\s*(.+)$/)
      if (!m)
        return fail(
          'Efeito inválido: ' + part + '. Use nome = valor, nome += valor ou nome -= valor.',
        )
      const [, key, op, val] = m
      const die = val.match(/^d([1-9]\d{0,7})$/)
      return {
        id: key,
        op,
        ref: val.startsWith('$') ? val.slice(1) : undefined,
        value: typed(key, die ? '0' : val, op !== '=', op),
        die: die ? Number(die[1]) : undefined,
      }
    })
  }
  function fields(text: string, max: number) {
    const a = splitFields(text, '|')
    if (a.length > max) fail('Campos em excesso')
    return a
  }
  function checkText(text: string) {
    for (const m of text.matchAll(/{{(.*?)}}/g)) variable(m[1])
    if (/{{|}}/.test(text.replace(/{{[\w.-]+}}/g, ''))) fail('Interpolação inválida')
    return text
  }
  const refs: { key: string; line: number }[] = []
  for (const raw of source.split(/\r?\n/)) {
    line++
    const s = raw.trim()
    if (s.startsWith('@act ')) {
      if (guards.length) fail('Ato dentro de condição')
      act = s.slice(5).trim()
      if (scene) scene.act = act
    } else if (s.startsWith('@art ') || s.startsWith('@audio ')) {
      const audio = s.startsWith('@audio ')
      const asset = s.slice(audio ? 7 : 5).trim()
      const valid = audio
        ? /\.(mp3|ogg)$/i.test(asset)
        : asset === '@bilheteria' || /\.(webp|png|jpe?g)$/i.test(asset)
      if (!valid || /[\\/]/.test(asset) || guards.length || (audio && scene)) fail('Mídia inválida')
      if (audio) book.audio = asset
      else (scene ?? book).art = asset
    } else if (!scene && s.startsWith('@theme ')) {
      const theme = s.slice(7)
      if (theme !== 'paper' && theme !== 'night' && theme !== 'snow') fail('Tema inválido')
      book.theme = theme
    } else if (s.startsWith('::') && !s.startsWith(':::')) {
      if (guards.length) fail('@end ausente')
      const [key, title] = fields(s.slice(2), 2)
      if (ids.has(id(key))) fail('Passagem duplicada: ' + key)
      ids.add(key)
      scene = {
        act,
        id: key,
        title: title || key,
        line,
        blocks: [],
        effects: [],
        choices: [],
        end: false,
      }
      book.scenes.push(scene)
    } else if (!scene) {
      if (!s) continue
      if (s.startsWith('@plot ')) book.plot.push(s.slice(6))
      else if (s.startsWith('@lang ')) {
        const locale = s.slice(6)
        if (locale !== 'en' && locale !== 'pt-BR') fail('Idioma inválido')
        book.lang = locale
      } else if (s.startsWith('@legacy ')) {
        const keys = s
          .slice(8)
          .split(',')
          .map((k) => k.trim())
        for (const key of keys) {
          variable(key)
          if (book.locals?.includes(key)) fail('Variável local não pode atravessar partidas')
        }
        book.legacy = [...new Set([...(book.legacy ?? []), ...keys])]
      } else if (s.startsWith('@accept ')) {
        if (!/^[a-f0-9]{64}$/.test(s.slice(8))) fail('Revisão inválida')
        ;(book.accepts ??= []).push(s.slice(8))
      } else if (s.startsWith('@var ') || s.startsWith('@local ') || s.startsWith('@set ')) {
        const m = s.match(/^@(?:var|local|set)\s+([\w.-]+)\s*=\s*(.+)$/)
        if (!m) fail('@var nome = valor')
        if (Object.hasOwn(book.initial, id(m[1]))) fail('Variável duplicada')
        book.initial[m[1]] = literal(m[2], s.startsWith('@set '))
        if (s.startsWith('@set ') && !Array.isArray(book.initial[m[1]]))
          fail('Esperava lista de itens')
        if (s.startsWith('@local ')) (book.locals ??= []).push(m[1])
      } else if (s.startsWith('@event ') || s.startsWith('@every ')) {
        const [key, when, action] = fields(s.slice(7), 3)
        if (!when || !action || book.events.some((e) => e.id === key))
          fail('Evento inválido ou duplicado')
        book.events.push({
          repeat: s.startsWith('@every '),
          id: id(key),
          when: guard(when),
          effects: effects(action),
        })
      } else if (s.startsWith('@goal ')) {
        const [key, list, title, when] = fields(s.slice(6), 4)
        if (!list || !title || book.goals.some((g) => g.id === key))
          fail('Marco inválido ou duplicado')
        const targets = list.split(',').map((t) => id(t.trim()))
        targets.forEach((key) => refs.push({ key, line }))
        book.goals.push({ id: id(key), targets, title, when: guard(when) })
      } else if (s.startsWith('@expect ')) {
        const [at, when, title, ref] = fields(s.slice(8), 4)
        if (!title || !when || (ref && !/^(character|canon|thread):.+$/.test(ref)))
          fail('Regra de continuidade inválida')
        refs.push({ key: at, line })
        book.expectations.push({ at, when: guard(when), title, ref, line })
      } else if (s.startsWith('@stat ')) {
        const [key, label] = fields(s.slice(6), 2)
        variable(key)
        book.stats.push({ id: key, label: label || key })
      } else if (s.startsWith('@test ')) {
        const [key, seed, steps, to, expected] = fields(s.slice(6), 5)
        if (
          !to ||
          Number(seed) > 4294967295 ||
          !/^\d+$/.test(seed) ||
          !/^([0-9]+(, *[0-9]+)*)?$/.test(steps) ||
          book.scenarios.some((t) => t.id === key)
        )
          fail('Teste inválido')
        refs.push({ key: to, line })
        book.scenarios.push({
          expected: guard(expected),
          id: id(key),
          seed: Number(seed),
          path: steps ? steps.split(',').map(Number) : [],
          to,
        })
      } else fail('Esperava declaração ou :: passagem')
    } else if (s.startsWith('@if ')) guards.push(guard(s.slice(4)))
    else if (s === '@end') {
      if (!guards.pop()) fail('@end sem @if')
    } else if (s.startsWith('@') || s.startsWith('+ ') || s.startsWith('* ')) {
      if (guards.length) fail('@if aceita somente prosa')
      if (s.startsWith('@do ')) scene.effects.push(...effects(s.slice(4)))
      else if (s === '@finish' && !scene.end) scene.end = true
      else if (s.startsWith('+ ') || s.startsWith('* ')) {
        const [link, when, action, rawNote, repeat] = fields(s.slice(2), 5)
        if (repeat && repeat !== (s.startsWith('*') ? 'mark-used' : 'effects-once'))
          fail('Use mark-used com * ou effects-once com +')
        const note = rawNote ? literal(rawNote) : ''
        if (typeof note !== 'string') fail('Use um texto entre aspas para a nota de chegada')
        const m = link.match(/^(.+?)\s*->\s*(@call\s+)?([\w.-]+|@return)$/)
        if (!m || !m[1].trim()) fail('+ Escolher -> destino')
        if (m[3] !== '@return') refs.push({ key: m[3], line })
        else if (m[2]) fail('Use @return sem @call')
        scene.choices.push({
          note: note ? checkText(note) : undefined,
          once: s.startsWith('*'),
          ...(repeat === 'mark-used' ? { markUsed: true } : {}),
          ...(repeat === 'effects-once' ? { effectsOnce: true } : {}),
          label: checkText(m[1].trim()),
          to: m[3],
          call: !!m[2],
          when: guard(when),
          effects: effects(action),
          line,
        })
      } else fail('Diretiva inválida: ' + s)
    } else
      scene.blocks.push({
        text: checkText(raw.replace(/^(\s*)\\(?=@|::|[+*] )/, '$1')),
        guards: [...guards],
      })
  }
  if (guards.length) fail('@end ausente')
  if (!scene) fail('Adicione uma passagem :: inicio')
  for (const r of refs)
    if (!ids.has(r.key)) {
      line = r.line
      fail('Destino desconhecido: ' + r.key)
    }
  for (const node of book.scenes)
    if (node.end === !!node.choices.length) {
      line = node.line
      fail('Use escolhas ou @finish em ' + node.id)
    }
  return book
}
