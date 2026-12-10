import { useMemo } from 'react'
import { useI18n } from '@/i18n'
import { BookReaderApp } from '@/modules/reader/BookReaderApp'
import { createPublishedStoryDataSource } from '@/modules/reader/reader-datasource'

interface StoryViewerViewProps {
  storyId: string
  onBackHome?: () => void
  onOpenStudio?: (bookId: string) => void
}

export function StoryViewerView({
  storyId,
  onBackHome,
  onOpenStudio,
}: StoryViewerViewProps) {
  const { locale } = useI18n()
  const dataSource = useMemo(() => createPublishedStoryDataSource(storyId), [storyId])

  return (
    <BookReaderApp
      dataSource={dataSource}
      locale={locale}
      onBack={onBackHome}
      onOpenStudio={onOpenStudio}
    />
  )
}
