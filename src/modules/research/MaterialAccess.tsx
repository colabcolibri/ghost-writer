import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components'
import type { CollectionTomeSummary } from '@/lib/collection-repository'
import type { MaterialItem } from '@/types/book'
import { useI18n } from '@/i18n'

export type AudienceProps = {
  tomes?: CollectionTomeSummary[]
  audience: string
  setAudience: (value: string) => void
}

export function audienceSettings(audience: string) {
  return {
    volume: audience.startsWith('book:') ? audience.slice(5) : undefined,
    future: audience === 'future',
  }
}

export function materialActive(file: MaterialItem, future: boolean) {
  return future ? (file.access?.defaultActive ?? true) : (file.access?.active ?? true)
}

export function MaterialFilters({
  shared,
  tomes,
  audience,
  select,
  filter,
  change,
  disabled,
}: {
  shared: boolean
  tomes?: CollectionTomeSummary[]
  audience: string
  select: (value: string) => void
  filter: string
  change: (value: string) => void
  disabled: boolean
}) {
  const en = useI18n().locale === 'en'
  const audiences = [
    { value: 'collection', label: en ? 'Entire collection' : 'Coleção inteira' },
    ...(tomes ?? []).map((t) => ({
      value: 'book:' + t.bookId,
      label: (t.label ? t.label + ' · ' : '') + t.bookId,
    })),
    { value: 'future', label: en ? 'New volumes only' : 'Apenas volumes futuros' },
  ]
  const options = [
    ['all', en ? 'All' : 'Todos'],
    ['active', en ? 'Active' : 'Ativos'],
    ['inactive', en ? 'Inactive' : 'Inativos'],
  ]
  if (shared)
    options.push(
      ['local', en ? 'This book' : 'Deste livro'],
      ['shared', en ? 'Active from collection' : 'Ativos da coleção'],
    )
  return (
    <div className="flex flex-wrap items-center gap-2">
      {tomes && (
        <Select
          items={audiences}
          value={audience}
          onValueChange={(value) => value && select(value)}
          disabled={disabled}
        >
          <SelectTrigger
            aria-label={en ? 'Manage access for' : 'Gerenciar acesso para'}
            className="max-w-full text-xs"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {audiences.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {options.map(([value, label]) => (
        <Button
          type="button"
          size="sm"
          key={value}
          aria-pressed={filter === value}
          variant={filter === value ? 'secondary' : 'ghost'}
          onClick={() => change(value)}
        >
          {label}
        </Button>
      ))}
      {tomes && (
        <p className="w-full text-xs text-muted-foreground">
          {audience === 'collection'
            ? en
              ? 'Pausing an item blocks it in every volume. Resuming restores individual settings.'
              : 'Pausar um item bloqueia o acesso em todos os volumes. Reativar restaura as escolhas de cada livro.'
            : audience === 'future'
              ? en
                ? 'Set the default for new volumes. Existing volumes keep their settings.'
                : 'Defina o padrão dos próximos volumes. Os livros atuais mantêm suas escolhas.'
              : en
                ? 'Access changes apply to the selected volume. Edits and deletions affect the collection.'
                : 'O acesso muda só no volume selecionado. Editar ou excluir o item afeta a coleção.'}
        </p>
      )}
    </div>
  )
}

export function MaterialToggle({
  file,
  future,
  global,
  disabled,
  update,
}: {
  file: MaterialItem
  future: boolean
  global: boolean
  disabled: boolean
  update: (active: boolean) => void
}) {
  const en = useI18n().locale === 'en'
  if (!file.access) return null
  if (!future && file.access.researchPaused && !file.access.blockedBy)
    return (
      <span className="text-muted-foreground text-xs">
        {en ? 'Research paused' : 'Pesquisa pausada'}
      </span>
    )
  if (!future && file.access.blockedBy)
    return (
      <span className="text-muted-foreground text-xs">
        {file.access.blockedBy === 'root'
          ? en
            ? 'Library paused'
            : 'Acervo pausado'
          : (en ? 'Paused by ' : 'Pausado em ') + file.access.blockedBy}
      </span>
    )
  if (file.scope === 'collection' && !global && !future && !file.access.enabled)
    return (
      <span className="text-muted-foreground text-xs">
        {en ? 'Paused by collection' : 'Pausado na coleção'}
      </span>
    )
  const active = materialActive(file, future)
  const label = active ? (en ? 'Active' : 'Ativo') : en ? 'Inactive' : 'Inativo'
  return (
    <Button
      type="button"
      size="sm"
      variant={active ? 'secondary' : 'outline'}
      role="switch"
      aria-checked={active}
      aria-label={(en ? 'Access' : 'Acesso') + ' · ' + (file.label ?? file.path)}
      disabled={disabled}
      onClick={() => update(!active)}
    >
      <span
        className={
          active
            ? 'size-2 rounded-full bg-emerald-500'
            : 'size-2 rounded-full border border-current'
        }
      />
      {label}
    </Button>
  )
}

export function matchesAccess(file: MaterialItem, filter: string, future: boolean) {
  const active = materialActive(file, future)
  if (filter === 'local') return file.scope === 'book'
  if (filter === 'shared') return file.scope === 'collection' && active
  return filter === 'all' || (filter === 'active') === active
}
