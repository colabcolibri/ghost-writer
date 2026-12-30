// Separators inside JSON strings belong to the value. Only effects accept
// multiple separators and array literals. Brackets in choice labels are prose.
export function splitFields(raw: string, delimiter: '|' | ';' | 'effects') {
  const parts: string[] = []
  let start = 0,
    quoted = false,
    arrayDepth = 0
  for (let i = 0; i < raw.length; i++) {
    if (quoted && raw[i] === '\\') {
      i++
      continue
    }
    if (raw[i] === '"') {
      quoted = !quoted
      continue
    }
    if (quoted) continue
    if (delimiter === '|' && raw.startsWith('||', i)) {
      i++
      continue
    }
    if (delimiter === 'effects') {
      if (raw[i] === '[') arrayDepth++
      if (raw[i] === ']' && arrayDepth) arrayDepth--
      if (arrayDepth || (raw[i] !== ';' && raw[i] !== ',')) continue
    } else if (raw[i] !== delimiter) continue
    parts.push(raw.slice(start, i).trim())
    start = i + 1
  }
  parts.push(raw.slice(start).trim())
  return parts
}
