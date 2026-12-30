export type EventLink = {
  id: string
  causeId?: string
  bookId?: string
  chapterId: string
  summary: string
}

// References are local to a thread. Earlier in the list means recorded first,
// not necessarily earlier in the story or reachable on the same route.
export function validateLinks(events: EventLink[]) {
  const seen = new Set<string>()
  for (const e of events) {
    if (!e.id || seen.has(e.id)) throw Error('Duplicate or missing event ID')
    if (e.causeId !== undefined && (!e.causeId || !seen.has(e.causeId)))
      throw Error('Invalid event cause')
    seen.add(e.id)
  }
}
export function eventText(event: EventLink, bookId?: string) {
  return [event.bookId || bookId || '?', event.chapterId, event.summary].join(' · ')
}
export function eventChain(events: EventLink[], event: EventLink, bookId?: string) {
  const nodes = new Map(events.map((e) => [e.id, e]))
  const seen = new Set([event.id])
  const chain = [eventText(event, bookId).slice(0, 150)]
  let parent = event.causeId
  while (parent && chain.length < 4 && !seen.has(parent)) {
    const cause = nodes.get(parent)
    if (!cause) break
    seen.add(parent)
    chain.unshift(eventText(cause, bookId).slice(0, 120))
    parent = cause.causeId
  }
  return chain.join(' → ')
}
export function confirmed(fact: { status?: string }) {
  return fact.status === undefined || fact.status === 'established'
}
