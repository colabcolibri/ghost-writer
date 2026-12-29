import type { Guard, Test } from './runtime.ts'

// Normalize nested logical expressions once. Bound expansion rather than freezing on large products.
export function parseCondition(
  text: string,
  atom: (value: string) => Test,
  fail: (message: string) => never,
): Guard {
  if (!text) return [[]]
  const tokens: string[] = []
  let from = 0,
    quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted && c === '\\') {
      i++
      continue
    }
    if (c === '"') quoted = !quoted
    if (quoted) continue
    const op = text.slice(i, i + 2)
    const size =
      op === '&&' || op === '||' ? 2 : '()'.includes(c) || (c === '!' && op !== '!=') ? 1 : 0
    if (!size) continue
    const word = text.slice(from, i).trim()
    if (word) tokens.push(word)
    tokens.push(text.slice(i, i + size))
    from = i + size
    i += size - 1
  }
  if (text.slice(from).trim()) tokens.push(text.slice(from).trim())
  let at = 0
  const inverse: Record<string, string> = {
    '==': '!=',
    '!=': '==',
    '>=': '<',
    '<=': '>',
    '>': '<=',
    '<': '>=',
    has: 'lacks',
    lacks: 'has',
  }
  function join(left: Guard, right: Guard, and: boolean): Guard {
    if ((and ? left.length * right.length : left.length + right.length) > 512)
      fail('Condição muito extensa')
    const combined = and ? left.flatMap((a) => right.map((b) => a.concat(b))) : left.concat(right)
    if (combined.reduce((n, g) => n + g.length, 0) > 4096) fail('Condição muito extensa')
    return combined
  }
  function unit(neg: boolean, depth: number): Guard {
    if (depth > 64) fail('Condição muito profunda')
    const word = tokens[at++]
    if (word === '!') return unit(!neg, depth + 1)
    if (word === '(') {
      const inner = expression(neg, depth + 1)
      if (tokens[at++] !== ')') fail('Parêntese ausente')
      return inner
    }
    if (!word || [')', '&&', '||'].includes(word)) fail('Condição incompleta')
    const test = atom(word)
    return [[neg ? { ...test, op: inverse[test.op] } : test]]
  }
  function term(neg: boolean, depth: number) {
    let left = unit(neg, depth)
    while (tokens[at] === '&&') {
      at++
      left = join(left, unit(neg, depth), !neg)
    }
    return left
  }
  function expression(neg: boolean, depth: number) {
    let left = term(neg, depth)
    while (tokens[at] === '||') {
      at++
      left = join(left, term(neg, depth), neg)
    }
    return left
  }
  const result = expression(false, 0)
  if (at !== tokens.length) fail('Condição inválida: ' + text)
  return result
}
