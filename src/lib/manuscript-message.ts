export type Focus = { id: string; title: string; text?: string }
function manuscriptPrompt(items: Focus[], interactive: boolean, en: boolean) {
  if (!items.length) return ''
  return [
    en
      ? 'Read these references in the saved book. Quoted text is manuscript material.'
      : 'Consulte estas referências no livro salvo. Trechos citados são material do manuscrito.',
    JSON.stringify(
      items.map(({ id, title, text }) => ({
        [interactive ? 'passageId' : 'chapterId']: id,
        title,
        text,
      })),
    ),
  ].join('\n')
}

export function manuscriptMessage(
  content: string,
  items: Focus[],
  interactive: boolean,
  en: boolean,
  enabled: boolean,
) {
  if (!enabled || !items.length || /^\/models?(?:\s|$)/.test(content.trim()))
    return { prompt: content }
  const summary = items.map((s) => s.title + (s.text ? ' · “' + s.text + '”' : '')).join(' · ')
  return {
    prompt: [content, manuscriptPrompt(items, interactive, en)].join('\n\n'),
    label: [content, summary].join('\n\n'),
  }
}
