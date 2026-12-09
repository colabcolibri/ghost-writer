import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import zlib from 'node:zlib'

const execFileAsync = promisify(execFile)

const PDF_MAGIC = '%PDF-'
const PDF_BASE64_MAGIC = 'JVBERi0'
const PDFTOTEXT_CANDIDATES = [
  'pdftotext',
  '/opt/homebrew/bin/pdftotext',
  '/usr/local/bin/pdftotext',
  '/usr/bin/pdftotext',
]
const PDFINFO_CANDIDATES = [
  'pdfinfo',
  '/opt/homebrew/bin/pdfinfo',
  '/usr/local/bin/pdfinfo',
  '/usr/bin/pdfinfo',
]

export interface ExtractedPdfResult {
  text: string
  pages?: number
  extractor: 'pdftotext' | 'fallback' | 'none'
}

/**
 * Ensures a PDF buffer contains raw binary `%PDF-` bytes rather than
 * accidental UTF-8 Base64 text (e.g. `JVBERi0...` or `data:application/pdf;base64,...`).
 */
export function normalizePdfBuffer(buffer: Buffer): Buffer {
  if (buffer.length < 5) return buffer
  const head = buffer.subarray(0, 64).toString('ascii').trimStart()
  if (head.startsWith(PDF_MAGIC)) return buffer

  if (head.startsWith('data:application/pdf;base64,')) {
    const raw = buffer.toString('ascii').trim()
    const commaIdx = raw.indexOf(',')
    if (commaIdx !== -1) {
      const decoded = Buffer.from(raw.slice(commaIdx + 1), 'base64')
      if (decoded.subarray(0, 5).toString('ascii') === PDF_MAGIC) {
        return decoded
      }
    }
  }

  if (head.startsWith(PDF_BASE64_MAGIC)) {
    const decoded = Buffer.from(buffer.toString('ascii').trim(), 'base64')
    if (decoded.subarray(0, 5).toString('ascii') === PDF_MAGIC) {
      return decoded
    }
  }

  return buffer
}

export function isBase64PdfString(content: string): boolean {
  const trimmed = content.trimStart()
  return (
    trimmed.startsWith(PDF_BASE64_MAGIC) ||
    trimmed.startsWith('data:application/pdf;base64,')
  )
}

async function runFirstAvailableBinary(
  candidates: string[],
  args: string[],
  maxBuffer = 20 * 1024 * 1024,
): Promise<string | null> {
  for (const bin of candidates) {
    try {
      const { stdout } = await execFileAsync(bin, args, {
        maxBuffer,
        timeout: 25_000,
      })
      return stdout
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code
      if (code === 'ENOENT') continue
      // Binary exists but failed on this file — don't keep trying other paths
      return null
    }
  }
  return null
}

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

function isLikelyReadableText(text: string): boolean {
  if (text.length < 3) return false
  let lettersOrSpaces = 0
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i)
    if (
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122) ||
      (code >= 48 && code <= 57) ||
      code === 32 ||
      (code >= 192 && code <= 255)
    ) {
      lettersOrSpaces += 1
    }
  }
  return lettersOrSpaces / text.length >= 0.72
}

function extractTextFromPdfStream(streamText: string): string[] {
  // Skip raw JPEG/image binary streams
  if (streamText.startsWith('\xff\xd8') || streamText.includes('\xff\xda')) {
    return []
  }
  const pieces: string[] = []
  const btBlocks = streamText.match(/BT[\s\S]*?ET/g) || []
  for (const block of btBlocks) {
    const literalRe = /\((?:\\.|[^\\()])*\)/g
    const matches = block.match(literalRe)
    if (!matches) continue
    const line = matches
      .map((m) => decodePdfLiteralString(m.slice(1, -1)))
      .join('')
      .replace(/[^\x20-\x7E\u00A0-\u024F\n\r\t]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (line && isLikelyReadableText(line)) pieces.push(line)
  }
  return pieces
}

/**
 * Lightweight zero-dependency fallback PDF text extractor.
 */
export function extractTextFromPdfBuffer(buffer: Buffer, maxChars = 200_000): string {
  const normalized = normalizePdfBuffer(buffer)
  const latin1 = normalized.toString('latin1')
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
        continue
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

/**
 * Extracts clean UTF-8 text from a PDF using poppler's `pdftotext` when available,
 * falling back to the built-in zlib extractor otherwise.
 */
export async function extractTextFromPdf(
  filePath: string,
  rawBuffer?: Buffer,
): Promise<ExtractedPdfResult> {
  const originalBuffer = rawBuffer ?? (await fs.readFile(filePath))
  const normalized = normalizePdfBuffer(originalBuffer)
  const needsTempFile = normalized !== originalBuffer

  let targetPath = filePath
  let tempPath: string | null = null

  try {
    if (needsTempFile) {
      tempPath = path.join(
        os.tmpdir(),
        `gw-pdf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.pdf`,
      )
      await fs.writeFile(tempPath, normalized)
      targetPath = tempPath
    }

    let pages: number | undefined
    const infoOut = await runFirstAvailableBinary(PDFINFO_CANDIDATES, [targetPath], 256 * 1024)
    if (infoOut) {
      const m = infoOut.match(/^Pages:\s+(\d+)/m)
      if (m) pages = Number(m[1])
    }

    const pdftotextOut = await runFirstAvailableBinary(PDFTOTEXT_CANDIDATES, [
      '-enc',
      'UTF-8',
      '-nopgbrk',
      targetPath,
      '-',
    ])

    if (pdftotextOut !== null) {
      const clean = pdftotextOut
        .replace(/\r\n/g, '\n')
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
      if (clean.length > 0) {
        return { text: clean, pages, extractor: 'pdftotext' }
      }
    }

    const fallback = extractTextFromPdfBuffer(normalized)
    if (fallback.length > 0) {
      return { text: fallback, pages, extractor: 'fallback' }
    }

    return { text: '', pages, extractor: 'none' }
  } finally {
    if (tempPath) {
      await fs.rm(tempPath, { force: true }).catch(() => undefined)
    }
  }
}
