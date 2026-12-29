import { BookOpen, GitBranch } from 'lucide-react'
import { useI18n } from '@/i18n'
import { Help } from '../narrative/Help'
export type Format = 'linear' | 'interactive'
export function FormatPicker({ value, change }: { value: Format; change: (f: Format) => void }) {
  const en = useI18n().locale === 'en'
  const label = en ? 'Reading format' : 'Formato de leitura'
  return (
    <fieldset className="space-y-2">
      <legend className="flex items-center gap-1 text-sm font-medium">
        {label}
        <Help
          label={label}
          text={
            en
              ? 'Each project has its own manuscript. You can adapt an existing book into a separate gamebook.'
              : 'Cada projeto tem um manuscrito próprio. Você pode adaptar um livro existente em uma cópia independente. O gênero define as ferramentas editoriais.'
          }
        />
      </legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {(['linear', 'interactive'] as const).map((f) => {
          const game = f === 'interactive',
            Icon = game ? GitBranch : BookOpen
          return (
            <button
              key={f}
              type="button"
              aria-pressed={value === f}
              onClick={() => change(f)}
              className="cursor-pointer rounded-lg border p-3 text-left aria-pressed:border-primary aria-pressed:bg-primary/5"
            >
              <span className="flex items-center gap-2 text-sm font-semibold">
                <Icon className="size-4" />
                {game ? (en ? 'Gamebook' : 'Livro-jogo') : en ? 'Linear book' : 'Livro linear'}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">
                {game
                  ? en
                    ? 'Branching passages, digital or numbered print.'
                    : 'Passagens e escolhas. Leitura digital ou impressa com seções numeradas.'
                  : en
                    ? 'Chapters read in order.'
                    : 'Capítulos em sequência, do início ao fim.'}
              </span>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
