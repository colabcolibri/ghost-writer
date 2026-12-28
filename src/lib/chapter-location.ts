type Location = { bookId?: string; chapterId: string }
export function otherVolume(current: string, loc: Location) {
  return Boolean(loc.bookId && loc.bookId !== current)
}
export function locationLabel(current: string, loc: Location) {
  return otherVolume(current, loc) ? loc.bookId + ' · ' + loc.chapterId : loc.chapterId
}
export function visitLocation(current: string, loc: Location, open: (id: string) => void) {
  if (otherVolume(current, loc)) {
    const query = new URLSearchParams({ book: loc.bookId!, chapter: loc.chapterId, view: 'chapter' })
    window.open('?' + query, '_blank', 'noopener,noreferrer')
  } else open(loc.chapterId)
}
