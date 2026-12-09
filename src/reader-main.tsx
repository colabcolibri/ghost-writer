import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { BookReaderApp } from '@/modules/reader/BookReaderApp'
import { createStandaloneApiDataSource } from '@/modules/reader/reader-datasource'

const dataSource = createStandaloneApiDataSource()
const browserLang =
  typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('en')
    ? 'en'
    : 'pt-BR'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BookReaderApp dataSource={dataSource} locale={browserLang} />
  </StrictMode>,
)
