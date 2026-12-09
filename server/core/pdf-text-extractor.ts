import zlib from 'node:zlib'

function decodePdfLiteralString(raw: string): string {
  let out = ''
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i]
    if (ch === '\\' && i + 1 < raw.length) {
      const next = raw[i + 1]
      if (next === 'n') {
        out += '\n'
        i += 1
      } else if (next === 'r') {
        out += '\r'
        i += 1
      } else if (next === 't') {
        out += '\t'
        i += 1
      } else if (next === '(' || next === ')' || next === '\\') {
        out += next
        i += 1
      } else if (/[0-7]/.test(next)) {
        const oct = raw.slice(i + 1, i + 4).match(/^[0-7]{1,3}/)?.[0] || ''
        if (oct) {
          out += String.fromCharCode(parseInt(oct, 8))
          i += oct.length
        }
      } else {
        out += next
        i += 1
      }
    } else {
      out += ch
    }
  }
  return out
}

function extractTextFromPdfStream(streamText: string): string[] {
  const pieces: string[] = []
  const btBlocks = streamText.match(/BT[\s\S]*?ET/g) || []
  for (const block of btBlocks) {
    // Match (text) Tj or [(text) -12 (more)] TJ
    const literalRe = /\((?:\\.|[^\\()])*\)/g
    const matches = block.match(literalRe)
    if (!matches) continue
    const line = matches
      .map((m) => decodePdfLiteralString(m.slice(1, -1)))
      .join('')
      .replace(/[^\x20-\x7E\u00A0-\u024F\n\r\t]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (line) pieces.push(line)
  }
  return pieces
}

/**
 * Lightweight zero-dependency PDF text extractor for reference documents.
 * Decompresses FlateDecode streams via Node's native zlib and extracts readable text.
 */
export function extractTextFromPdfBuffer(buffer: Buffer, maxChars = 120_000): string {
  const latin1 = buffer.toString('latin1')
  const collected: string[] = []
  let totalLen = 0

  const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g
  let match: RegExpExecArray | null
  while ((match = streamRe.exec(latin1)) !== null) {
    if (totalLen >= maxChars) break
    const rawStream = Buffer.from(match[1], 'latin1')
    let decodedText = ''
    try {
      decodedText = zlib.inflateSync(rawStream).toString('latin1')
    } catch {
      try {
        decodedText = zlib.inflateRawSync(rawStream).toString('latin1')
      } catch {
        decodedText = match[1]
      }
    }

    const lines = extractTextFromPdfStream(decodedText)
    for (const line of lines) {
      collected.push(line)
      totalLen += line.length + 1
      if (totalLen >= maxChars) break
    }
  }

  return collected.join('\n').trim()
}
