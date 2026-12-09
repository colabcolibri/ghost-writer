export interface EditorialStrings {
  tocTitle: string
  tableContinued: string
  tableContinuesNext: string
}

const EDITORIAL_STRINGS_BY_LANG: Record<string, EditorialStrings> = {
  pt: {
    tocTitle: 'Sumário',
    tableContinued: 'Continuação da tabela',
    tableContinuesNext: 'Continua na próxima página →',
  },
  en: {
    tocTitle: 'Contents',
    tableContinued: 'Table continued',
    tableContinuesNext: 'Continues on next page →',
  },
  es: {
    tocTitle: 'Índice',
    tableContinued: 'Continuación de la tabla',
    tableContinuesNext: 'Continúa en la página siguiente →',
  },
  fr: {
    tocTitle: 'Sommaire',
    tableContinued: 'Suite du tableau',
    tableContinuesNext: 'Suite page suivante →',
  },
  de: {
    tocTitle: 'Inhalt',
    tableContinued: 'Fortsetzung der Tabelle',
    tableContinuesNext: 'Fortsetzung auf der nächsten Seite →',
  },
  it: {
    tocTitle: 'Sommario',
    tableContinued: 'Continuazione della tabella',
    tableContinuesNext: 'Continua nella pagina successiva →',
  },
  nl: {
    tocTitle: 'Inhoud',
    tableContinued: 'Vervolg van de tabel',
    tableContinuesNext: 'Vervolg op de volgende pagina →',
  },
  pl: {
    tocTitle: 'Spis treści',
    tableContinued: 'Ciąg dalszy tabeli',
    tableContinuesNext: 'Ciąg dalszy na następnej stronie →',
  },
  ru: {
    tocTitle: 'Содержание',
    tableContinued: 'Продолжение таблицы',
    tableContinuesNext: 'Продолжение на следующей странице →',
  },
  ja: {
    tocTitle: '目次',
    tableContinued: '表の続き',
    tableContinuesNext: '次のページへ続く →',
  },
  ko: {
    tocTitle: '목차',
    tableContinued: '표 계속',
    tableContinuesNext: '다음 페이지에 계속 →',
  },
  zh: {
    tocTitle: '目录',
    tableContinued: '续表',
    tableContinuesNext: '接下页 →',
  },
  ar: {
    tocTitle: 'المحتويات',
    tableContinued: 'تتمة الجدول',
    tableContinuesNext: 'يتبع في الصفحة التالية ←',
  },
}

/**
 * Resolves localized editorial strings rendered *inside* the book (TOC, table continuations, etc.)
 * based on the book's own language rather than the Studio UI language.
 */
export function getEditorialStrings(
  bookLanguage?: string,
  overrides?: Partial<EditorialStrings>,
): EditorialStrings {
  const normalized = (bookLanguage || 'pt-BR').trim().toLowerCase()
  const baseLang = normalized.split('-')[0]
  const resolved =
    EDITORIAL_STRINGS_BY_LANG[normalized] ||
    EDITORIAL_STRINGS_BY_LANG[baseLang] ||
    EDITORIAL_STRINGS_BY_LANG.en

  return overrides ? { ...resolved, ...overrides } : resolved
}
