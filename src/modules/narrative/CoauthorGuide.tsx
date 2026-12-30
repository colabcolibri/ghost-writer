import { SceneProse } from './SceneProse'
import { gamebookPrompts } from '@/lib/gamebook-prompts'
import { useState } from 'react'
import { Button, Textarea } from '@/components'
import manual from '../../../skills/gamebook/references/manual.md?raw'
type Props = { en: boolean; dirty: boolean; passage?: string; ask: (prompt: string) => void }
export function CoauthorGuide({ en, dirty, passage, ask }: Props) {
  const [instruction, write] = useState('')
  const tasks = gamebookPrompts(en)
  return (
    <div className="pb-4 text-sm">
      <p className="mb-4 text-muted-foreground">
        {dirty
          ? en
            ? 'Save your changes first. The coauthor reads the saved book.'
            : 'Salve suas alterações primeiro. O coautor lê o livro salvo.'
          : en
            ? 'Choose a request, then edit it before sending.'
            : 'Escolha um pedido. Você pode ajustar a mensagem antes de enviar.'}
      </p>
      <Button size="sm" className="mb-4" onClick={() => ask('')}>
        {en ? 'Open conversation' : 'Abrir conversa'}
      </Button>
      <div className="grid gap-4">
        {(
          [
            [
              en ? 'Discuss the book' : 'Conversar sobre o livro',
              en
                ? 'Get a plan or feedback in chat. Your text stays as it is.'
                : 'Receba um plano ou diagnóstico na conversa. O texto fica como está.',
              [tasks[0], tasks[3]],
            ],
            [
              en ? 'Review before saving' : 'Revisar antes de salvar',
              en
                ? 'Compare the suggestion with the book. Accept, edit or decline it.'
                : 'Compare a sugestão com o livro. Você pode aceitar, ajustar ou recusar.',
              [tasks[1], tasks[2]],
            ],
          ] as const
        ).map(([label, info, items]) => (
          <section key={label} className="space-y-2 border-t pt-4">
            <h3 className="font-semibold">{label}</h3>
            <p className="text-muted-foreground">{info}</p>
            <div className="flex flex-wrap gap-2">
              {items.map(([name, request]) => (
                <Button
                  size="sm"
                  variant="outline"
                  key={name}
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
                  {name}
                </Button>
              ))}
            </div>
          </section>
        ))}
        {passage && (
          <section className="space-y-2 border-t pt-4">
            <h3 className="font-semibold">
              {en ? 'Edit and save this scene' : 'Editar e salvar esta cena'}
            </h3>
            <p className="text-muted-foreground">
              {en
                ? 'Sending this request authorizes a direct edit. You can compare the previous text in Versions.'
                : 'Ao enviar o pedido, você autoriza o coautor a salvar sem pedir aceite. A versão anterior fica em Versões.'}
            </p>
            <Textarea
              aria-label={en ? 'What should change?' : 'O que deve mudar?'}
              placeholder={
                en ? 'Describe the change…' : 'Ex. Encurte o diálogo final e mantenha as escolhas.'
              }
              value={instruction}
              onChange={(e) => write(e.target.value)}
            />
            <Button
              size="sm"
              disabled={dirty || !instruction.trim()}
              onClick={() =>
                ask(
                  [
                    en
                      ? 'Edit and save only this scene directly after validation. Verify the saved version and report changes.'
                      : 'Edite e salve diretamente só esta cena após validar. Confira a versão salva e relate as mudanças.',
                    passage,
                    instruction.trim(),
                  ].join('\n'),
                )
              }
            >
              {en ? 'Prepare request in chat' : 'Preparar pedido no chat'}
            </Button>
          </section>
        )}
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
