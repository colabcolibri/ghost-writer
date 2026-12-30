import type { LibraryTarget } from '@/lib/library-target'
import { useState } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components'
import { useI18n } from '@/i18n'
import { bibliography } from '@/lib/research'
import { library } from './repository'
export function BibliographyButton({ bookId, volume }: { bookId: LibraryTarget; volume?: string }) {
  const en = useI18n().locale === 'en'
  const [message, setMessage] = useState('')
  async function download() {
    try {
      const text = bibliography((await library(bookId, volume)).items)
      if (!text) {
        setMessage(
          en
            ? 'Check a source in Organize → Knowledge first.'
            : 'Confira uma fonte em Organizar → Conhecimento antes de exportar.',
        )
        return
      }
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([text + '\n'], { type: 'text/plain;charset=utf-8' }))
      link.download =
        (typeof bookId === 'string' ? bookId : bookId.collectionId) + '-bibliografia.txt'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      setMessage('')
    } catch {
      setMessage(en ? 'Could not load references.' : 'Falha ao carregar as referências.')
    }
  }
  return (
    <div>
      <Button size="sm" variant="outline" onClick={download}>
        <Download />
        {en ? 'Checked bibliography (.txt)' : 'Bibliografia conferida (.txt)'}
      </Button>
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
    </div>
  )
}
