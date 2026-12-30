import { SceneProse } from './SceneProse'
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
            ? 'These shortcuts prepare an editable message. Keep book context enabled. Review suggestions under Check proposals. Ask explicitly to save changes directly.'
            : 'Os atalhos preparam uma mensagem editável. Mantenha o contexto do livro ativo. O coautor lê a versão salva. Confira sugestões em Ver propostas. Para salvar direto, peça isso na mensagem.'}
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
        <SceneProse className="mt-4 leading-relaxed" text={manual} en={en} />
      </details>
    </div>
  )
}
