import { Label, Textarea } from '@/components'
import type { BookAgentContext, BookKind } from '@/types/book'
import { useI18n } from '@/i18n'

export const AGENT_CONTEXT_FIELDS: Array<{
  key: keyof BookAgentContext
  labelKey:
    | 'overview.fieldImageStyle'
    | 'overview.fieldGenre'
    | 'overview.fieldVoice'
    | 'overview.fieldWorld'
    | 'overview.fieldEditorial'
  placeholderKey:
    | 'overview.fieldImageStylePh'
    | 'overview.fieldGenrePh'
    | 'overview.fieldVoicePh'
    | 'overview.fieldWorldPh'
    | 'overview.fieldEditorialPh'
  rows: number
  spanFull?: boolean
}> = [
  {
    key: 'genreAndAudience',
    labelKey: 'overview.fieldGenre',
    placeholderKey: 'overview.fieldGenrePh',
    rows: 2,
  },
  {
    key: 'writingVoice',
    labelKey: 'overview.fieldVoice',
    placeholderKey: 'overview.fieldVoicePh',
    rows: 2,
  },
  {
    key: 'imageStyleGuide',
    labelKey: 'overview.fieldImageStyle',
    placeholderKey: 'overview.fieldImageStylePh',
    rows: 3,
    spanFull: true,
  },
  {
    key: 'worldRules',
    labelKey: 'overview.fieldWorld',
    placeholderKey: 'overview.fieldWorldPh',
    rows: 3,
    spanFull: true,
  },
  {
    key: 'editorialGuidelines',
    labelKey: 'overview.fieldEditorial',
    placeholderKey: 'overview.fieldEditorialPh',
    rows: 2,
    spanFull: true,
  },
]

export function EditorialFields({
  value,
  change,
  kind,
  shared,
}: {
  value: BookAgentContext
  change: (value: BookAgentContext) => void
  kind?: BookKind
  shared?: BookAgentContext
}) {
  const { t, locale } = useI18n()
  const en = locale === 'en'
  return (
    <div className="grid gap-3.5 sm:grid-cols-2">
      {AGENT_CONTEXT_FIELDS.map((field) => {
        const inherited = shared?.[field.key]
        const methods = kind === 'nonfiction' && field.key === 'worldRules'
        return (
          <div
            key={field.key}
            className={field.spanFull ? 'space-y-1.5 sm:col-span-2' : 'space-y-1.5'}
          >
            <Label htmlFor={'agent-ctx-' + field.key}>
              {methods
                ? en
                  ? 'Terms and methodology'
                  : 'Terminologia e método'
                : t(field.labelKey)}
            </Label>
            <Textarea
              id={'agent-ctx-' + field.key}
              rows={field.rows}
              value={value[field.key] ?? ''}
              onChange={(e) => change({ ...value, [field.key]: e.target.value })}
              placeholder={
                inherited ||
                (methods
                  ? en
                    ? 'Define terms and evidence criteria'
                    : 'Defina termos e critérios de evidência'
                  : t(field.placeholderKey))
              }
            />
            {inherited && (
              <p className="text-xs text-muted-foreground">
                {value[field.key]?.trim()
                  ? en
                    ? 'Book override. Clear to inherit.'
                    : 'Exceção deste livro. Limpe para herdar.'
                  : en
                    ? 'Inherited from collection'
                    : 'Herdado da coleção'}
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}
