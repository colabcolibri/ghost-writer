import { useState, useEffect } from 'react'
import { Play } from 'lucide-react'
import { Button } from '@/components'
import type { Story } from '../../../narrative/index'
import { useAudit } from './useAudit'

export function SceneTest({
  story,
  id,
  en,
  seed,
  play,
}: {
  story: Story
  id: string
  en: boolean
  seed: number
  play: (path: number[]) => void
}) {
  const [requested, request] = useState<Story>()
  const checking = requested === story
  const { report, failure } = useAudit(checking ? story : undefined, seed)
  const path = report?.routes[id]
  useEffect(() => {
    if (checking && Array.isArray(path)) play(path)
  }, [path, checking, play])
  return (
    <>
      <Button
        size="sm"
        disabled={checking && !failure && !report}
        onClick={() => (story.scenes[0].id === id ? play([]) : request(story))}
      >
        <Play />
        {checking && !failure && !report
          ? en
            ? 'Finding route…'
            : 'Buscando caminho…'
          : en
            ? 'Test scene'
            : 'Testar cena'}
      </Button>
      {checking && (failure || (report && !Array.isArray(path))) && (
        <div role="status" className="w-full rounded-lg bg-muted p-3 text-sm">
          {failure ||
            (en
              ? 'No route found in this search. Check incoming choices and conditions on the map.'
              : 'A busca não encontrou uma rota até aqui. Confira as entradas no mapa e as condições das escolhas.')}
        </div>
      )}
    </>
  )
}
