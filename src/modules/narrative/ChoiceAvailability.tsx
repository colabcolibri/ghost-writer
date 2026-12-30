import { useId } from 'react'
import type { Exit } from '../../../narrative/authoring'

export type Availability = Pick<Exit, 'once' | 'markUsed' | 'effectsOnce'>
function modes(en: boolean) {
  return [
    {
      label: en ? 'Keep available' : 'Manter disponível',
      hint: en
        ? 'Readers can choose this again when they return.'
        : 'Ao voltar, o leitor pode escolher de novo.',
    },
    {
      label: en ? 'Hide after use' : 'Ocultar após o uso',
      hint: en
        ? 'Disappears for this playthrough. Keep another way out.'
        : 'Desaparece nesta partida. Deixe outra saída para quem voltar.',
    },
    {
      label: en ? 'Mark as used' : 'Marcar como utilizada',
      hint: en
        ? 'Remains visible but cannot be chosen again.'
        : 'Continua visível com a indicação “Já utilizada”, sem permitir novo clique.',
    },
  ]
}
const index = (value: Availability) => (!value.once ? 0 : value.markUsed ? 2 : 1)
export function availabilityLabel(value: Availability, en: boolean) {
  return modes(en)[index(value)].label
}

export function ChoiceAvailability({
  value,
  change,
  en,
  effects,
}: {
  value: Availability
  change: (next: Availability) => void
  en: boolean
  effects?: string
}) {
  const name = useId()
  const options = modes(en)
  const selected = index(value)
  return (
    <fieldset className="@container min-w-0 space-y-2">
      <legend className="text-sm font-medium">
        {en ? 'When the reader returns' : 'Quando o leitor voltar'}
      </legend>
      <div className="grid gap-1 rounded-xl border bg-muted/40 p-1 @lg:grid-cols-3">
        {options.map((option, i) => (
          <label
            key={i}
            className={
              'flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm focus-within:ring-2 focus-within:ring-ring ' +
              (selected === i
                ? 'bg-card font-medium text-foreground shadow-sm'
                : 'text-muted-foreground hover:bg-card/70')
            }
          >
            <input
              type="radio"
              name={name}
              className="accent-primary"
              checked={selected === i}
              onChange={() => change({ once: i !== 0, markUsed: i === 2, effectsOnce: false })}
            />
            {option.label}
          </label>
        ))}
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">{options[selected].hint}</p>
      {!value.once && (effects?.trim() || value.effectsOnce) && (
        <label className="flex items-start gap-2 text-sm">
          <input
            className="mt-1 accent-primary"
            type="checkbox"
            checked={!!value.effectsOnce}
            onChange={(e) => change({ once: false, effectsOnce: e.target.checked })}
          />
          {en
            ? 'Apply this choice’s effects only the first time'
            : 'Aplicar os efeitos desta escolha só na primeira vez'}
        </label>
      )}
    </fieldset>
  )
}
