import { useMemo, useState } from 'react'
import { Check, Image as ImageIcon, Plus, Search, X } from 'lucide-react'
import { AppDialog } from '@/components/templates/app-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/utils'
import type { BookAsset } from '@/types/book'

export interface AppReferencePickerProps {
  references: BookAsset[]
  selectedNames: string[]
  onChange: (nextNames: string[]) => void
  pageSize?: number
  maxSelect?: number
  buttonLabel?: string
}

function getAssetCategory(asset: BookAsset): string {
  if (asset.category) return asset.category
  if (asset.name.startsWith('ficha-')) return 'personagens'
  if (asset.name.startsWith('local-')) return 'cenarios'
  return 'geral'
}

export function AppReferencePicker({
  references,
  selectedNames,
  onChange,
  pageSize = 24,
  maxSelect,
  buttonLabel,
}: AppReferencePickerProps) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [visibleCount, setVisibleCount] = useState(pageSize)

  const refByName = useMemo(
    () => new Map(references.map((r) => [r.name, r])),
    [references],
  )

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const ref of references) {
      set.add(getAssetCategory(ref))
    }
    return Array.from(set).sort()
  }, [references])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return references.filter((ref) => {
      const cat = getAssetCategory(ref)
      if (categoryFilter !== 'all' && cat !== categoryFilter) return false
      if (!q) return true
      return ref.name.toLowerCase().includes(q) || cat.toLowerCase().includes(q)
    })
  }, [references, search, categoryFilter])

  const visibleItems = filtered.slice(0, visibleCount)
  const remaining = Math.max(0, filtered.length - visibleItems.length)

  function toggleName(name: string) {
    if (maxSelect === 1) {
      onChange(selectedNames.includes(name) ? [] : [name])
      setOpen(false)
      return
    }
    onChange(
      selectedNames.includes(name)
        ? selectedNames.filter((n) => n !== name)
        : [...selectedNames, name],
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {selectedNames.map((name) => {
          const item = refByName.get(name)
          return (
            <span
              key={name}
              className="bg-muted/50 inline-flex items-center gap-1.5 rounded-md border py-1 pr-1.5 pl-2 text-xs"
            >
              {item ? (
                <img
                  src={item.url}
                  alt={name}
                  loading="lazy"
                  decoding="async"
                  className="size-4 rounded-sm object-cover"
                />
              ) : (
                <ImageIcon className="text-muted-foreground size-3.5" />
              )}
              <span className="max-w-44 truncate">{name}</span>
              <button
                type="button"
                onClick={() => toggleName(name)}
                className="text-muted-foreground hover:text-destructive rounded p-0.5 cursor-pointer"
                title={t('common.delete')}
              >
                <X className="size-3" />
              </button>
            </span>
          )
        })}

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-xs"
          onClick={() => {
            setVisibleCount(pageSize)
            setOpen(true)
          }}
        >
          <Plus className="size-3.5" />
          {buttonLabel || t('common.selectReferences')}
        </Button>
      </div>

      <AppDialog
        open={open}
        onOpenChange={setOpen}
        title={t('common.selectReferences')}
        description={t('common.selectedCount', { count: selectedNames.length })}
        maxWidthClass="max-w-3xl"
        footer={
          <Button type="button" onClick={() => setOpen(false)}>
            {t('common.close')}
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              <Button
                type="button"
                size="sm"
                variant={categoryFilter === 'all' ? 'default' : 'outline'}
                className="h-7 text-xs"
                onClick={() => {
                  setCategoryFilter('all')
                  setVisibleCount(pageSize)
                }}
              >
                {t('common.allCategories')} ({references.length})
              </Button>
              {categories.map((cat) => (
                <Button
                  key={cat}
                  type="button"
                  size="sm"
                  variant={categoryFilter === cat ? 'default' : 'outline'}
                  className="h-7 text-xs capitalize"
                  onClick={() => {
                    setCategoryFilter(cat)
                    setVisibleCount(pageSize)
                  }}
                >
                  {cat === 'geral' ? t('common.generalCategory') : cat}
                </Button>
              ))}
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setVisibleCount(pageSize)
                }}
                placeholder={t('common.searchReferencesPh')}
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>

          {visibleItems.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              {t('common.noReferencesFound')}
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {visibleItems.map((ref) => {
                const isSelected = selectedNames.includes(ref.name)
                return (
                  <button
                    key={ref.name}
                    type="button"
                    onClick={() => toggleName(ref.name)}
                    className={cn(
                      'group relative flex flex-col overflow-hidden rounded-lg border text-left transition-all cursor-pointer',
                      isSelected
                        ? 'border-primary ring-primary/30 ring-2'
                        : 'hover:border-foreground/30',
                    )}
                  >
                    <div className="bg-muted/30 relative aspect-square w-full overflow-hidden">
                      <img
                        src={ref.url}
                        alt={ref.name}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform group-hover:scale-[1.03]"
                      />
                      {isSelected && (
                        <span className="bg-primary text-primary-foreground absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full shadow">
                          <Check className="size-3" />
                        </span>
                      )}
                      {ref.category && (
                        <Badge
                          variant="secondary"
                          className="bg-background/85 absolute bottom-1.5 left-1.5 text-[10px] capitalize"
                        >
                          {ref.category}
                        </Badge>
                      )}
                    </div>
                    <span className="truncate px-2 py-1.5 text-[11px] font-medium">
                      {ref.name}
                    </span>
                  </button>
                )
              })}
            </div>
          )}

          {remaining > 0 && (
            <div className="flex justify-center pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setVisibleCount((c) => c + pageSize)}
              >
                {t('common.loadMore', { count: remaining })}
              </Button>
            </div>
          )}
        </div>
      </AppDialog>
    </div>
  )
}
