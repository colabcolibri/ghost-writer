import { useState } from 'react'
import { Button, Input } from '@/components'
import {
  addVariable,
  addChoiceRule,
  operators,
  type RuleMode,
  type Story,
} from '../../../narrative/index'
import { GuidedSelect } from './Help'

type Props = { en: boolean; source: string; edit: (text: string) => void }
function ValueField({
  en,
  type,
  value,
  set,
}: {
  en: boolean
  type: string
  value: string
  set: (v: string) => void
}) {
  if (type === 'boolean')
    return (
      <GuidedSelect
        ariaLabel={en ? 'Value' : 'Valor'}
        help={en ? 'Whether this fact is true.' : 'Indica se o fato é verdadeiro ou falso.'}
        value={value || 'true'}
        options={[
          { value: 'true', label: en ? 'Yes' : 'Sim' },
          { value: 'false', label: en ? 'No' : 'Não' },
        ]}
        onValueChange={set}
      />
    )
  return (
    <label className="block min-w-0 text-xs">
      {en ? 'Value' : 'Valor'}
      <Input
        className="mt-1"
        value={value}
        type={type === 'number' ? 'number' : 'text'}
        step="any"
        onChange={(e) => set(e.target.value)}
      />
    </label>
  )
}
export function VariableForm({ en, source, edit }: Props) {
  const [id, name] = useState('')
  const [type, choose] = useState('number')
  const [value, set] = useState('')
  const [error, warn] = useState('')
  return (
    <details className="rounded-lg border p-3 text-sm">
      <summary className="cursor-pointer">{en ? 'Create a variable' : 'Criar variável'}</summary>
      <div className="mt-2 grid items-end gap-2 sm:grid-cols-2">
        <label className="text-xs">
          {en ? 'Variable ID' : 'ID da variável'}
          <Input
            value={id}
            placeholder={en ? 'coins' : 'moedas'}
            onChange={(e) => name(e.target.value)}
          />
        </label>
        <GuidedSelect
          ariaLabel={en ? 'Data type' : 'Tipo de dado'}
          value={type}
          help={
            en
              ? 'Choose the initial value. An inventory starts empty.'
              : 'Defina o valor no começo da partida. Um inventário começa vazio e guarda itens sem repetição.'
          }
          onValueChange={(v) => {
            choose(v)
            set('')
          }}
          options={[
            { value: 'number', label: en ? 'Number' : 'Número' },
            { value: 'boolean', label: en ? 'Yes or no' : 'Sim ou não' },
            { value: 'string', label: en ? 'Text' : 'Texto' },
            { value: 'inventory', label: en ? 'Inventory' : 'Inventário' },
          ]}
        />
        {type !== 'inventory' && <ValueField {...{ type, en, value, set }} />}
        <Button
          disabled={
            !id.trim() || (type === 'number' && (!value || !Number.isFinite(Number(value))))
          }
          onClick={() => {
            try {
              edit(
                addVariable(
                  source,
                  id.trim(),
                  type === 'inventory'
                    ? []
                    : type === 'number'
                      ? Number(value)
                      : type === 'boolean'
                        ? value !== 'false'
                        : value,
                ),
              )
              name('')
              set('')
              warn('')
            } catch (e) {
              warn(String(e))
            }
          }}
        >
          {en ? 'Add variable' : 'Adicionar variável'}
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
    </details>
  )
}

export function ChoiceRules({
  en,
  source,
  edit,
  story,
  line,
}: Props & { story: Story; line: number }) {
  const ids = Object.keys(story.initial)
  const [variable, pick] = useState('')
  const [mode, choose] = useState<RuleMode>('all')
  const [op, change] = useState('')
  const [value, set] = useState('')
  const [error, warn] = useState('')
  const id = ids.includes(variable) ? variable : ids[0]
  if (!id) return <VariableForm {...{ en, source, edit }} />
  const initial = story.initial[id]
  const ops = operators(initial, mode)
  const operator = ops.includes(op) ? op : ops[0]
  const labels: Record<string, string> = en
    ? {
        '==': 'Equals',
        '!=': 'Differs from',
        '>=': 'At least',
        '<=': 'At most',
        '>': 'Above',
        '<': 'Below',
        has: 'Contains',
        lacks: 'Missing',
        '=': 'Set',
        '+=': 'Add',
        '-=': 'Remove',
      }
    : {
        '==': 'Igual a',
        '!=': 'Diferente de',
        '>=': 'Pelo menos',
        '<=': 'No máximo',
        '>': 'Mais de',
        '<': 'Menos de',
        has: 'Contém',
        lacks: 'Não contém',
        '=': 'Definir',
        '+=': 'Adicionar',
        '-=': 'Remover',
      }
  return (
    <details className="my-2 rounded-lg border p-3">
      <summary className="cursor-pointer text-sm">{en ? 'Build a rule' : 'Montar regra'}</summary>
      <div className="my-3 grid items-end gap-2 sm:grid-cols-2">
        <GuidedSelect
          ariaLabel={en ? 'Rule' : 'Regra'}
          help={
            en
              ? 'Conditions control availability. Effects happen after choosing.'
              : 'Uma condição restringe a escolha ou dá outra forma de liberá-la. Um efeito acontece depois da decisão.'
          }
          value={mode}
          onValueChange={(v) => {
            choose(v as RuleMode)
            change('')
          }}
          options={[
            { value: 'all', label: en ? 'Require (and)' : 'Exigir também (e)' },
            { value: 'any', label: en ? 'Allow if (or)' : 'Permitir também (ou)' },
            { value: 'effect', label: en ? 'On selection' : 'Após escolher' },
          ]}
        />
        <GuidedSelect
          ariaLabel={en ? 'Variable' : 'Variável'}
          help={en ? 'A value from World and rules.' : 'Valor declarado em Universo e regras.'}
          value={id}
          onValueChange={(v) => {
            pick(v)
            set('')
            change('')
          }}
          options={ids.map((value) => ({ value, label: value }))}
        />
        <GuidedSelect
          ariaLabel={en ? 'Operation' : 'Operação'}
          help={
            en
              ? 'Operations depend on variable type.'
              : 'As opções dependem do tipo da variável e da regra.'
          }
          value={operator}
          onValueChange={change}
          options={ops.map((value) => ({ value, label: labels[value] }))}
        />
        <ValueField {...{ en, type: typeof initial, value, set }} />
      </div>
      <Button
        size="sm"
        variant="outline"
        disabled={!value && typeof initial !== 'boolean'}
        onClick={() => {
          try {
            edit(addChoiceRule(source, line, { id, mode, operator, raw: value || 'true' }))
            warn('')
          } catch (e) {
            warn(String(e))
          }
        }}
      >
        {en ? 'Append rule' : 'Acrescentar regra'}
      </Button>
      {error && <p role="alert">{error}</p>}
    </details>
  )
}
