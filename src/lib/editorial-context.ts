import type { BookAgentContext } from '../types/book.ts'

export const contextKeys = [
  'genreAndAudience',
  'writingVoice',
  'imageStyleGuide',
  'worldRules',
  'editorialGuidelines',
] as const satisfies readonly (keyof BookAgentContext)[]

// Empty overrides resume inheritance. Never persist an effective value as a local override.
export function editorialContext(
  local?: BookAgentContext,
  shared?: BookAgentContext,
): BookAgentContext {
  const result: BookAgentContext = {}
  for (const key of contextKeys) {
    const value = local?.[key]?.trim() || shared?.[key]?.trim()
    if (value) result[key] = value
  }
  return result
}
