// Delimiters in JSON string literals belong to the value.
export function splitFields(raw: string, delimiter: string) {
  const parts: string[] = []
  let start = 0,
    quoted = false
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
    if (raw.startsWith(delimiter, i)) {
      parts.push(raw.slice(start, i).trim())
      i += delimiter.length - 1
      start = i + 1
    }
  }
  parts.push(raw.slice(start).trim())
  return parts
}
