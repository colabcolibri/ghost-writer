function normalize(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

export function catalogSearch(query: string) {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  return (...fields: unknown[]) => {
    if (!words.length) return true
    const text = normalize(fields.flat().join(' '))
    return words.every((word) => text.includes(word))
  }
}
