import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { GhostI18nProvider, cn } from '@ghost/ui/base'
import { Globe } from 'lucide-react'
import { en } from './locales/en'
import { ptBR, type TranslationDict } from './locales/pt-BR'

export type Locale = 'pt-BR' | 'en'

const STORAGE_KEY = 'ghost:locale'
const LEGACY_STORAGE_KEY = 'atelie:locale'

const DICTIONARIES: Record<Locale, TranslationDict> = {
  'pt-BR': ptBR,
  en,
}

type NestedKeyOf<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends Record<string, unknown>
    ? NestedKeyOf<T[K], `${Prefix}${K}.`>
    : `${Prefix}${K}`
}[keyof T & string]

export type TranslationKey = NestedKeyOf<TranslationDict>

interface I18nContextValue {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nContextValue | null>(null)

function detectInitialLocale(): Locale {
  try {
    const saved =
      window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem(LEGACY_STORAGE_KEY)
    if (saved === 'pt-BR' || saved === 'en') return saved
    const nav = window.navigator.language.toLowerCase()
    if (nav.startsWith('pt')) return 'pt-BR'
    return 'en'
  } catch {
    return 'pt-BR'
  }
}

function resolvePath(dict: TranslationDict, key: string): string {
  const parts = key.split('.')
  let current: unknown = dict
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part]
    } else {
      return key
    }
  }
  return typeof current === 'string' ? current : key
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(detectInitialLocale)

  useEffect(() => {
    document.documentElement.lang = locale
    try {
      window.localStorage.setItem(STORAGE_KEY, locale)
    } catch {
      // Ignore storage errors
    }
  }, [locale])

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next)
  }, [])

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) => {
      const template = resolvePath(DICTIONARIES[locale], key)
      if (!params) return template
      return template.replace(/\{(\w+)\}/g, (_, name: string) =>
        name in params ? String(params[name]) : `{${name}}`,
      )
    },
    [locale],
  )

  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t])

  return (
    <I18nContext.Provider value={value}>
      <GhostI18nProvider locale={locale} onLocaleChange={setLocaleState}>
        {children}
      </GhostI18nProvider>
    </I18nContext.Provider>
  )
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider')
  }
  return ctx
}

export function AppLanguageToggle({
  className,
  showLabel = true,
}: {
  className?: string
  showLabel?: boolean
}) {
  const { locale, setLocale, t } = useI18n()

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-md border bg-background/60 p-0.5 text-xs',
        className,
      )}
      aria-label={t('common.languageLabel')}
      title={t('common.uiLanguageTitle')}
    >
      <Globe className="text-muted-foreground mx-1.5 size-3.5 shrink-0" />
      {showLabel && (
        <span className="text-muted-foreground mr-1.5 hidden text-xs font-medium sm:inline">
          {t('common.uiLanguageShort')}:
        </span>
      )}
      {(['pt-BR', 'en'] as const).map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => setLocale(code)}
          className={cn(
            'rounded px-1.5 py-0.5 font-medium transition-colors cursor-pointer',
            locale === code
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {code === 'pt-BR' ? 'PT' : 'EN'}
        </button>
      ))}
    </div>
  )
}
