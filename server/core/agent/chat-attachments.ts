import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import type { AgentChatAttachment } from './types.ts'

export const CHAT_ATTACHMENTS_DIR_NAME = '.gw-chat-attachments'
const MAX_CHAT_IMAGE_BYTES = 10 * 1024 * 1024 // 10 MB per image

const MIME_TO_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
}

const EXT_TO_MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
}

function getAttachmentsDir(booksRoot: string): string {
  return path.join(path.resolve(booksRoot), CHAT_ATTACHMENTS_DIR_NAME)
}

function sanitizeBaseName(rawName: string): string {
  const withoutExt = rawName.replace(/\.[^.]+$/, '')
  const cleaned = withoutExt
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return cleaned || 'imagem'
}

export async function saveChatImageAttachment(
  booksRoot: string,
  input: {
    name?: string
    mimeType?: string
    dataBase64: string
  },
): Promise<AgentChatAttachment> {
  let mimeType = (input.mimeType || '').toLowerCase().trim()
  let rawBase64 = (input.dataBase64 || '').trim()

  const dataUrlMatch = rawBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/)
  if (dataUrlMatch) {
    mimeType = mimeType || dataUrlMatch[1].toLowerCase()
    rawBase64 = dataUrlMatch[2]
  }

  const ext = MIME_TO_EXT[mimeType]
  if (!ext) {
    throw new Error(
      `Formato de imagem não suportado (${mimeType || 'desconhecido'}). Use PNG, JPG, WebP ou GIF.`,
    )
  }

  const buffer = Buffer.from(rawBase64, 'base64')
  if (buffer.length === 0) {
    throw new Error('Imagem vazia.')
  }
  if (buffer.length > MAX_CHAT_IMAGE_BYTES) {
    throw new Error('Imagem excede o limite de 10 MB.')
  }

  const id = `att-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`
  const displayName = input.name?.trim() || `${id}${ext}`
  const safeStem = sanitizeBaseName(displayName)
  const fileName = `${id}-${safeStem}${ext}`

  const dir = getAttachmentsDir(booksRoot)
  await fs.mkdir(dir, { recursive: true })
  const fullPath = path.join(dir, fileName)
  await fs.writeFile(fullPath, buffer)

  return {
    id,
    fileName,
    name: displayName,
    mimeType: EXT_TO_MIME[ext] || mimeType,
    path: fullPath,
    url: `/api/agent/attachments/${encodeURIComponent(fileName)}`,
    sizeBytes: buffer.length,
  }
}

export async function readChatImageAttachment(
  booksRoot: string,
  rawFileName: string,
): Promise<{ buffer: Buffer; mimeType: string; fileName: string }> {
  const safeName = path.basename(rawFileName).trim()
  if (!safeName || safeName !== rawFileName || safeName.startsWith('.')) {
    throw new Error('Nome de anexo inválido.')
  }
  const ext = path.extname(safeName).toLowerCase()
  const mimeType = EXT_TO_MIME[ext]
  if (!mimeType) {
    throw new Error('Tipo de anexo não suportado.')
  }

  const dir = getAttachmentsDir(booksRoot)
  const resolved = path.resolve(dir, safeName)
  if (!resolved.startsWith(`${dir}${path.sep}`)) {
    throw new Error('Acesso fora da pasta de anexos não permitido.')
  }

  const buffer = await fs.readFile(resolved)
  return { buffer, mimeType, fileName: safeName }
}
