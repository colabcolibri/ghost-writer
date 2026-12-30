import { useState } from 'react'
import { Button } from '@/components'
import { useI18n } from '@/i18n'
import type { BookAsset } from '@/types/book'

export function PortraitSuggestion({
  image,
  preview,
  link,
  shared,
}: {
  image: BookAsset
  preview: () => void
  link: () => Promise<void>
  shared: boolean
}) {
  const en = useI18n().locale === 'en'
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function accept() {
    setPending(true)
    setError('')
    try {
      await link()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setPending(false)
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-muted/25 p-3">
      <button type="button" onClick={preview} title={image.name} className="cursor-zoom-in">
        <img className="h-20 w-16 rounded-lg object-cover" src={image.url} alt={image.name} />
      </button>
      <div className="min-w-32 flex-1 text-sm">
        <p className="font-medium">{en ? 'Suggested portrait' : 'Sugestão de avatar'}</p>
        <p className="text-muted-foreground break-all">{image.name}</p>
        {shared && (
          <p className="text-xs">
            {en ? 'Applies to the entire collection.' : 'O vínculo vale para toda a coleção.'}
          </p>
        )}
      </div>
      <Button size="sm" disabled={pending} onClick={accept}>
        {en ? 'Link portrait' : 'Vincular avatar'}
      </Button>
      {error && (
        <p role="alert" className="basis-full text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
