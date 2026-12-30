import fs from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import { contextKeys, editorialContext } from '../../src/lib/editorial-context.ts'
import type { BookAgentContext } from '../../src/types/book.ts'

export const contextSchema = z.partialRecord(z.enum(contextKeys), z.string().max(20000))

export async function collectionContext(dir?: string): Promise<BookAgentContext> {
  if (!dir) return {}
  const file = path.join(dir, 'collection.json')
  if (!(await fs.lstat(file)).isFile()) throw Error('Coleção inválida.')
  const record = JSON.parse(await fs.readFile(file, 'utf8'))
  return editorialContext(record.agentContext)
}
