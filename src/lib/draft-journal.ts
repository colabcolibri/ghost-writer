export type Draft = { key: string; chapterId: string; text: string }
const prefix = (book: string, created: string) => 'gw:draft:' + JSON.stringify([book, created]) + ':'
const owner = Math.random().toString(36).slice(2)
export function journal(book: string, created: string, chapterId: string, text: string) {
  const key = prefix(book, created) + owner + ':' + chapterId
  try {
    localStorage.setItem(key, text)
  } catch {
    /* Disk saving remains available without browser storage. */
  }
  return { key, chapterId, text }
}
export function forget(draft: Draft) {
  try {
    if (localStorage.getItem(draft.key) === draft.text) localStorage.removeItem(draft.key)
  } catch {
    /* Storage may be disabled. */
  }
}
export function recover(book: string, created: string, chapters: Record<string, string>) {
  const drafts: Draft[] = []
  const start = prefix(book, created)
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i)
      if (!key?.startsWith(start)) continue
      const chapterId = key.slice(key.lastIndexOf(':') + 1)
      const text = localStorage.getItem(key)
      if (text === null || !Object.hasOwn(chapters, chapterId)) continue
      const draft = { key, chapterId, text }
      if (chapters[chapterId] === text) forget(draft)
      else drafts.push(draft)
    }
  } catch {
    /* Ignore inaccessible storage. */
  }
  return drafts
}
