import { compile } from './compiler.ts'
import { readExit, formatExit, replaceRegion, sections } from './authoring.ts'
import type { Value } from './runtime.ts'

export type RuleMode = 'all' | 'any' | 'effect'
export function operators(value: Value, mode: RuleMode) {
  if (Array.isArray(value)) return mode === 'effect' ? ['+=', '-='] : ['has', 'lacks']
  if (mode === 'effect') return typeof value === 'number' ? ['=', '+=', '-='] : ['=']
  return typeof value === 'number' ? ['==', '!=', '>=', '<=', '>', '<'] : ['==', '!=']
}

function literal(value: Value, raw: string) {
  if (typeof value === 'number') {
    if (!raw.trim() || !Number.isFinite(Number(raw))) throw Error('Número inválido')
    return JSON.stringify(Number(raw))
  }
  if (typeof value === 'boolean') {
    if (!['true', 'false'].includes(raw)) throw Error('Valor inválido')
    return raw
  }
  return JSON.stringify(raw)
}
export function addVariable(source: string, id: string, value: Value) {
  if (!/^[A-Za-z][\w.-]*$/.test(id))
    throw Error(
      'Use uma letra inicial e depois letras sem acento, números, ponto, hífen ou sublinhado.',
    )
  const pos = sections(source)[0]?.start ?? 0
  const next = replaceRegion(source, pos, pos, [
    (Array.isArray(value) ? '@set ' : '@var ') + id + ' = ' + JSON.stringify(value),
  ])
  if (sections(source).length) compile(next)
  return next
}
export function addChoiceRule(
  source: string,
  line: number,
  rule: { id: string; mode: RuleMode; operator: string; raw: string },
) {
  const { id, mode, operator, raw } = rule
  const { initial, scenes } = compile(source)
  if (
    !Object.hasOwn(initial, id) ||
    !operators(initial[id], mode).includes(operator) ||
    !scenes.some((scene) => scene.choices.some((c) => c.line === line))
  )
    throw Error('Escolha ou operação inválida')
  const choice = readExit(source.split(/\r?\n/)[line - 1])
  const term = id + ' ' + operator + ' ' + literal(initial[id], raw)
  if (mode === 'effect') choice.effects = [choice.effects, term].filter(Boolean).join('; ')
  else
    choice.when = choice.when
      ? '(' + choice.when + ') ' + (mode === 'all' ? '&&' : '||') + ' ' + term
      : term
  const next = replaceRegion(source, line - 1, line, [formatExit(choice)])
  compile(next)
  return next
}
