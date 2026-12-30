import { useState, type ReactNode } from 'react'
import { AppSelect, Button, Input } from '@/components'
import { CodeXml } from 'lucide-react'
import type { Value } from '../../../narrative/runtime'

type Props = {
  id: string
  value: Value
  en: boolean
  commit: (value: Value) => void
  children: ReactNode
}
export function InitialValue({ id, value, en, commit, children }: Props) {
  const [raw, toggle] = useState(false)
  const label = (en ? 'Starting value of ' : 'Valor inicial de ') + id
  const type = Array.isArray(value)
    ? en
      ? 'Inventory'
      : 'Inventário'
    : typeof value === 'boolean'
      ? en
        ? 'Yes or no'
        : 'Sim ou não'
      : typeof value === 'number'
        ? en
          ? 'Number'
          : 'Número'
        : en
          ? 'Text'
          : 'Texto'
  const advanced = en ? 'Edit declaration' : 'Editar declaração'
  return (
    <div className="min-w-0 flex flex-1 basis-52 flex-wrap gap-2 items-center">
      {raw ? (
        children
      ) : (
        <>
          <div className="min-w-0 flex-1 basis-36">
            <span className="block font-medium text-sm [overflow-wrap:anywhere]">{id}</span>
            <small className="text-muted-foreground">{type}</small>
          </div>
          <div className="min-w-32 flex-1 basis-32">
            {typeof value === 'boolean' ? (
              <AppSelect
                value={String(value)}
                ariaLabel={label}
                options={[
                  { value: 'true', label: en ? 'Yes' : 'Sim' },
                  { value: 'false', label: en ? 'No' : 'Não' },
                ]}
                onValueChange={(v) => commit(v === 'true')}
              />
            ) : Array.isArray(value) ? (
              <span className="text-sm text-muted-foreground">
                {value.length ? value.join(', ') : en ? 'Starts empty' : 'Começa vazio'}
              </span>
            ) : (
              <Input
                key={JSON.stringify([id, value])}
                aria-label={label}
                defaultValue={String(value)}
                type={typeof value === 'number' ? 'number' : 'text'}
                step="any"
                onBlur={(e) => {
                  const field = e.currentTarget
                  if (typeof value === 'number' && !Number.isFinite(field.valueAsNumber)) {
                    field.value = String(value)
                    return
                  }
                  const next = typeof value === 'number' ? field.valueAsNumber : field.value
                  if (next !== value) commit(next)
                }}
              />
            )}
          </div>
        </>
      )}
      <Button
        size="icon"
        variant="ghost"
        aria-pressed={raw}
        title={advanced}
        aria-label={advanced + ' · ' + id}
        onClick={() => toggle(!raw)}
      >
        <CodeXml />
      </Button>
    </div>
  )
}
