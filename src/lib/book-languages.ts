export interface BookLanguageOption {
  code: string
  label: string
}

export const BOOK_LANGUAGE_OPTIONS: BookLanguageOption[] = [
  { code: 'pt-BR', label: 'Português (Brasil)' },
  { code: 'pt-PT', label: 'Português (Portugal)' },
  { code: 'en', label: 'English' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
  { code: 'it', label: 'Italiano' },
  { code: 'nl', label: 'Nederlands' },
  { code: 'pl', label: 'Polski' },
  { code: 'ru', label: 'Русский' },
  { code: 'ja', label: '日本語 (Japanese)' },
  { code: 'ko', label: '한국어 (Korean)' },
  { code: 'zh-CN', label: '中文 (简体)' },
  { code: 'ar', label: 'العربية (Arabic)' },
]

export function findBookLanguageOption(code?: string): BookLanguageOption | undefined {
  if (!code) return undefined
  const normalized = code.trim().toLowerCase()
  return BOOK_LANGUAGE_OPTIONS.find((opt) => opt.code.toLowerCase() === normalized)
}
