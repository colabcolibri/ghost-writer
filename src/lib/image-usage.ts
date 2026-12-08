import { parseImageBlock, splitMarkdownParagraphs, type IllustrationMode } from '@/lib/markdown-utils'
import type { BookAsset, BookChapter } from '@/types/book'

export interface ImageUsageLocation {
  chapterId: string
  chapterTitle: string
  paragraphIndex: number
  mode: IllustrationMode
  caption: string
}

export interface BookAssetWithUsage {
  asset: BookAsset
  usages: ImageUsageLocation[]
}

const MODE_LABELS: Record<IllustrationMode, string> = {
  inline: 'No texto',
  left: 'À esquerda do texto',
  right: 'À direita do texto',
  opening: 'Abertura',
  'full-page': 'Página inteira',
}

export function getIllustrationModeLabel(mode: IllustrationMode): string {
  return MODE_LABELS[mode]
}

function normalizeAssetName(rawSrc: string): string {
  return rawSrc.trim().replace(/^assets\//, '')
}

/**
 * Scans all chapters to map exactly where each image in `assets/` is used,
 * its display mode, caption, and paragraph position.
 */
export function buildImageUsageMap(
  assets: BookAsset[],
  chapters: BookChapter[],
  chaptersContent: Record<string, string>,
): BookAssetWithUsage[] {
  const orderedChapters = [...chapters].sort((a, b) => a.order - b.order)
  const usageByName = new Map<string, ImageUsageLocation[]>()

  for (const chapter of orderedChapters) {
    const paragraphs = splitMarkdownParagraphs(chaptersContent[chapter.id] || '')
    paragraphs.forEach((paragraph, paragraphIndex) => {
      const parsed = parseImageBlock(paragraph)
      if (!parsed) return

      const fileName = normalizeAssetName(parsed.rawSrc)
      const list = usageByName.get(fileName) || []
      list.push({
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        paragraphIndex,
        mode: parsed.mode,
        caption: parsed.caption,
      })
      usageByName.set(fileName, list)
    })
  }

  return assets.map((asset) => ({
    asset,
    usages: usageByName.get(asset.name) || [],
  }))
}
