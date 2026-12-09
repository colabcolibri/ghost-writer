import { useI18n } from '@/i18n'
import type { CharacterMapEntry } from '@/types/book'

interface CharacterAppearancesListProps {
  entry: CharacterMapEntry
  compact?: boolean
  onJumpToLocation: (chapterId: string, paragraphIndex?: number) => void
}

export function CharacterAppearancesList({
  entry,
  compact = false,
  onJumpToLocation,
}: CharacterAppearancesListProps) {
  const { t } = useI18n()

  if (entry.chapters.length === 0) {
    return (
      <p className="text-muted-foreground text-xs italic sm:text-sm">
        {t('inspector.castNoAppearances')}
      </p>
    )
  }

  return (
    <div className={compact ? 'space-y-3' : 'space-y-4'}>
      {entry.chapters.map((ch) => (
        <div key={ch.chapterId} className="space-y-1.5">
          <p className={compact ? 'text-xs font-semibold' : 'text-sm font-medium'}>
            {ch.chapterTitle}{' '}
            <span className="text-muted-foreground font-normal">({ch.count})</span>
          </p>
          <div className="space-y-1.5">
            {ch.occurrences.map((occ) => (
              <button
                key={occ.id}
                type="button"
                onClick={() => onJumpToLocation(occ.chapterId, occ.paragraphIndex)}
                className={`hover:bg-accent/60 bg-muted/30 block w-full rounded-lg text-left leading-relaxed transition-colors cursor-pointer ${
                  compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm'
                }`}
              >
                <span className="text-muted-foreground">{occ.before}</span>
                <mark
                  className="rounded px-1 font-medium"
                  style={{
                    backgroundColor: `${entry.character.color}24`,
                    color: entry.character.color,
                  }}
                >
                  {occ.matchedText}
                </mark>
                <span className="text-muted-foreground">{occ.after}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
