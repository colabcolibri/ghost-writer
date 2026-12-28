const stop = new Set(
  'para pelo pela como este esta isso esse essa mais quero pode faça voce sobre with this that from have your please what would about'.split(
    ' ',
  ),
)
export function terms(text: string) {
  return new Set(
    (
      text
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .match(/[\p{L}\p{N}]{4,}/gu) ?? []
    ).filter((term) => !stop.has(term)),
  )
}
export function relevance(query: Set<string>, content: string) {
  if (!query.size) return 0
  let score = 0
  for (const word of terms(content)) if (query.has(word)) score++
  return score
}
