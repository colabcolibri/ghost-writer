import fs from 'node:fs/promises'
import { extractText } from 'unpdf'

const PDF_MAGIC = '%PDF-'
const PDF_BASE64_MAGIC = 'JVBERi0'

export interface ExtractedPdfResult {
  text: string
  pages?: number
  extractor: 'unpdf' | 'none'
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

/**
 * Cross-platform (Windows / macOS / Linux) PDF text extractor powered by `unpdf`
 * (pure JS Mozilla PDF.js — zero external OS binaries required).
 */
export async function extractTextFromPdf(
  filePath: string,
  rawBuffer?: Buffer,
): Promise<ExtractedPdfResult> {
  const originalBuffer = rawBuffer ?? (await fs.readFile(filePath))
  const normalized = normalizePdfBuffer(originalBuffer)

  try {
    const { totalPages, text } = await extractText(new Uint8Array(normalized), {
      mergePages: true,
    })
    const clean = (typeof text === 'string' ? text : '')
      .replace(/\r\n/g, '\n')
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim()

    if (clean.length > 0) {
      return { text: clean, pages: totalPages, extractor: 'unpdf' }
    }
    return { text: '', pages: totalPages, extractor: 'none' }
  } catch {
    return { text: '', extractor: 'none' }
  }
}
