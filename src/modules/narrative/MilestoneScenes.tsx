import { useState } from 'react'
import { Input } from '@/components'
import type { Story } from '../../../narrative/index'

export function MilestoneScenes({
  story,
  selected,
  en,
}: {
  story: Story
  selected: string[]
  en: boolean
}) {
  const [query, search] = useState('')
  const [ids, set] = useState(selected)
  const normalize = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const matches = story.scenes.filter((s) =>
    normalize([s.title, s.act, s.id].join(' ')).includes(normalize(query.trim())),
  )
  const label = en ? 'Search scenes or acts' : 'Buscar cena ou ato'
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="font-medium">
        {en ? 'Scenes that count' : 'Cenas que cumprem o marco'} · {ids.length}
      </legend>
      {ids.map((id) => (
        <input type="hidden" name="scene" key={id} value={id} />
      ))}
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div className="divide-y rounded-lg border">
        {matches.map((s) => (
          <label
            key={s.id}
            className="flex items-start gap-3 p-3 cursor-pointer hover:bg-muted/50 has-checked:bg-primary/5"
          >
            <input
              type="checkbox"
              className="mt-1 accent-primary"
              checked={ids.includes(s.id)}
              onChange={(e) =>
                set(e.target.checked ? [...ids, s.id] : ids.filter((id) => id !== s.id))
              }
            />
            <span className="min-w-0 wrap-anywhere">
              {s.title}
              <span className="block text-xs text-muted-foreground">{s.act || s.id}</span>
            </span>
          </label>
        ))}
        {!matches.length && (
          <p className="p-3 text-muted-foreground">
            {en ? 'No matching scenes' : 'Nenhuma cena encontrada'}
          </p>
        )}
      </div>
    </fieldset>
  )
}
