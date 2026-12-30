import { rules } from './RuleMenu'
import { sections, readExit } from '../../../narrative/authoring'
function parts(source: string) {
  const lines = source.split(/\r?\n/)
  const scenes = sections(source)
  return new Map(
    [{ id: '', title: '', start: 0, end: scenes[0]?.start ?? lines.length }, ...scenes].map((s) => [
      s.id,
      { title: s.title, text: lines.slice(s.start, s.end).join('\n').trim() },
    ]),
  )
}

function preview(text: string, titles: ReturnType<typeof parts>, en: boolean) {
  return text
    .split('\n')
    .slice(1)
    .map((line) => {
      if (line.trim() === '@finish') return en ? 'End of story' : 'Fim da história'
      if (!/^[+*] /.test(line.trim())) return line
      const exit = readExit(line)
      if (!exit.to || exit.when || exit.effects || exit.note || exit.call || exit.once) return line
      return '→ ' + exit.label + ' · ' + (titles.get(exit.to)?.title ?? exit.to)
    })
    .join('\n')
}

function worldSummary(text: string, en: boolean) {
  const count = new Map<string, number>()
  for (const line of text.split('\n')) {
    const kind = line.trim().split(/\s+/)[0]
    if (!kind.startsWith('@')) continue
    const name = en ? kind.slice(1) : (rules[kind]?.[0] ?? kind)
    count.set(name, (count.get(name) ?? 0) + 1)
  }
  return Array.from(count, ([name, n]) => name + ' · ' + n).join('    ')
}
function worldDiff(a: string, b: string, en: boolean) {
  const first = a.split('\n'),
    second = b.split('\n')
  function changed(lines: string[], other: string[]) {
    const known = new Set(other)
    return Array.from(new Set(lines.filter((line) => !known.has(line) && line.trim()))).map(
      (line) => {
        const [kind, ...value] = line.trim().split(/\s+/)
        if (kind === '@test') {
          const [name, , path, target] = value
            .join(' ')
            .split('|')
            .map((v) => v.trim())
          return (
            (en ? 'Route test' : 'Teste de rota') +
            ' · ' +
            (path ? name : en ? 'Opening' : 'Abertura') +
            (target ? ' → ' + target : '')
          )
        }
        return (
          (en ? kind.replace(/^@/, '') : (rules[kind]?.[0] ?? kind)) +
          ' · ' +
          value.join(' ').split('|')[0].trim()
        )
      },
    )
  }
  return [changed(first, second), changed(second, first)]
}

export function SceneChanges({
  base,
  next,
  en,
  label,
}: {
  base: string
  next: string
  en: boolean
  label: string
}) {
  const before = parts(base)
  const after = parts(next)
  const world = worldDiff(before.get('')?.text ?? '', after.get('')?.text ?? '', en)
  const changes = [...new Set([...after.keys(), ...before.keys()])].filter(
    (id) => before.get(id)?.text !== after.get(id)?.text,
  )
  return (
    <div className="divide-y border-y">
      {changes.map((id) => {
        const a = before.get(id),
          b = after.get(id)
        return (
          <details key={id} className="py-3" open={changes.length === 1}>
            <summary className="cursor-pointer font-medium wrap-anywhere">
              {id ? (b ?? a)?.title || id : en ? 'World and rules' : 'Universo e regras'} ·{' '}
              {!a
                ? en
                  ? 'Added'
                  : 'Inclusão'
                : !b
                  ? en
                    ? 'Removed'
                    : 'Remoção'
                  : en
                    ? 'Edited'
                    : 'Alteração'}
            </summary>
            {!id && (
              <p className="text-xs py-2 text-muted-foreground">
                {en
                  ? 'Changed rules are summarized below. Expand the script for the exact values.'
                  : 'Confira abaixo as regras alteradas. Para ver os valores completos, abra a comparação de código.'}
              </p>
            )}
            <div className="grid gap-3 pt-2">
              {(
                [
                  [en ? 'Saved book' : 'Livro salvo', a],
                  [label, b],
                ] as const
              ).map(([heading, part], i) => (
                <div key={i} className="rounded-lg bg-muted/50 p-3">
                  <h4 className="text-xs font-semibold text-muted-foreground">
                    {heading}
                    {id && part ? ' · ' + part.title : ''}
                  </h4>
                  <p className="mt-2 whitespace-pre-wrap wrap-anywhere">
                    {typeof part === 'object'
                      ? id
                        ? preview(part.text, i === 0 ? before : after, en)
                        : world[i].length
                          ? world[i].join('\n')
                          : world[1 - i].length
                            ? en
                              ? 'No unique rules'
                              : 'Sem regras exclusivas'
                            : worldSummary(part.text, en)
                      : en
                        ? 'Scene absent'
                        : 'Cena ausente'}
                  </p>
                </div>
              ))}
            </div>
          </details>
        )
      })}
      <details className="py-3">
        <summary className="cursor-pointer">
          {en ? 'Compare full script and order' : 'Comparar código completo e ordem das cenas'}
        </summary>
        <Diff base={base} next={next} en={en} />
      </details>
    </div>
  )
}

export function Diff({ base, next, en }: { base: string; next: string; en: boolean }) {
  const a = base.split('\n'),
    b = next.split('\n')
  let start = 0,
    end = 0
  while (start < a.length && a[start] === b[start]) start++
  while (
    end < Math.min(a.length, b.length) - start &&
    a[a.length - 1 - end] === b[b.length - 1 - end]
  )
    end++
  return (
    <>
      <p>
        {en ? 'Changes from line' : 'Alterações a partir da linha'} {start + 1}
      </p>
      <div className="wrap-anywhere font-mono text-sm">
        <pre className="whitespace-pre-wrap bg-red-500/10">
          {a
            .slice(start, a.length - end)
            .map((l) => '- ' + l)
            .join('\n')}
        </pre>
        <pre className="whitespace-pre-wrap bg-green-500/10">
          {b
            .slice(start, b.length - end)
            .map((l) => '+ ' + l)
            .join('\n')}
        </pre>
      </div>
    </>
  )
}
