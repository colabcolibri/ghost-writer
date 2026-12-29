import { gamebookPrompts } from '@/lib/gamebook-prompts'
import { Button } from '@/components'
import manual from '../../../skills/gamebook/references/manual.md?raw'
type Props = { en: boolean; dirty: boolean; passage?: string; ask: (prompt: string) => void }
export function CoauthorGuide({ en, dirty, passage, ask }: Props) {
  const tasks = gamebookPrompts(en)
  return (
    <div className="pb-4 text-sm">
      <p className="my-3 text-muted-foreground">
        {dirty
          ? en
            ? 'Save changes before asking about this draft.'
            : 'Salve as alterações antes de pedir uma leitura deste rascunho.'
          : en
            ? 'These shortcuts prepare an editable message. Keep book context enabled. Check staged changes under Check proposals.'
            : 'Os atalhos preparam uma mensagem editável. Mantenha o contexto do livro ativo. O coautor lê a versão salva. Confira alterações em Ver propostas.'}
      </p>
      <div className="flex flex-wrap gap-2">
        {tasks.map(([label, request]) => (
          <Button
            size="sm"
            variant="outline"
            key={label}
            disabled={dirty}
            onClick={() =>
              ask(
                request +
                  (passage
                    ? (en ? '\nPassage in focus · ' : '\nPassagem em foco · ') + passage
                    : ''),
              )
            }
          >
            {label}
          </Button>
        ))}
      </div>
      <details className="mt-4">
        <summary className="cursor-pointer">
          {en ? 'Gamebook manual (Portuguese)' : 'Manual de coautoria e Ghost Script'}
        </summary>
        <div className="mt-3 max-h-96 space-y-3 overflow-auto leading-relaxed">
          {manual
            .split(/(```[\s\S]*?```)/)
            .flatMap((p) => (p.startsWith('```') ? [p] : p.split(/\n\n/)))
            .map((p) => p.trim())
            .filter(Boolean)
            .map((part, i) =>
              part.startsWith('#') ? (
                <h3 key={i} className="font-serif text-xl">
                  {part.replace(/^#+ /, '')}
                </h3>
              ) : part.startsWith('```') ? (
                <pre className="whitespace-pre-wrap break-words rounded bg-muted p-3" key={i}>
                  {part.replace(/^```\w*\n?|\n?```$/g, '')}
                </pre>
              ) : (
                <p key={i} className="whitespace-pre-wrap break-words">
                  {part.replaceAll('**', '')}
                </p>
              ),
            )}
        </div>
      </details>
    </div>
  )
}
