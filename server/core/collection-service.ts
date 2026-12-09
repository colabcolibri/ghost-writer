import fs from 'node:fs/promises'
import path from 'node:path'
import { ensureBookGitRepo, recordBookSnapshot } from './book-history.ts'
import {
  countWords,
  defaultTagCategoriesForBookKind,
  entityFileNameForBookKind,
  normalizeCharacterRecord,
  readEntitiesFromDir,
  readJson,
  resolveBookLocation,
  sanitizeSegment,
  searchBook,
  slugifyId,
  writeFileAtomic,
  writeJson,
  type BookMetaFile,
} from './book-service.ts'

export interface CollectionTomeRef {
  bookId: string
  order: number
  label?: string
}

export interface CollectionFile {
  id: string
  title: string
  subtitle?: string
  description?: string
  bookKind?: 'fiction' | 'nonfiction'
  createdAt: string
  updatedAt: string
  tomes: CollectionTomeRef[]
}

export interface CollectionSummary {
  id: string
  title: string
  subtitle?: string
  description?: string
  bookKind: 'fiction' | 'nonfiction'
  updatedAt: string
  tomes: CollectionTomeRef[]
  sharedCharacterCount: number
}

async function resolveCollectionBookKind(
  colDir: string,
  col: CollectionFile,
): Promise<'fiction' | 'nonfiction'> {
  if (col.bookKind === 'nonfiction' || col.bookKind === 'fiction') {
    return col.bookKind
  }
  const firstTome = [...(col.tomes || [])].sort((a, b) => a.order - b.order)[0]
  if (firstTome) {
    const firstMeta = await readJson<BookMetaFile | null>(
      path.join(colDir, 'tomes', firstTome.bookId, 'book.json'),
      null,
    )
    if (firstMeta?.bookKind === 'nonfiction' || firstMeta?.bookKind === 'fiction') {
      return firstMeta.bookKind
    }
  }
  return 'fiction'
}

function resolveCollectionDir(booksRoot: string, collectionId: string): string {
  const safeId = sanitizeSegment(collectionId)
  const resolvedRoot = path.resolve(booksRoot)
  const resolvedCol = path.resolve(resolvedRoot, safeId)
  if (!resolvedCol.startsWith(resolvedRoot + path.sep)) {
    throw new Error(`Access outside books root is forbidden: ${collectionId}`)
  }
  return resolvedCol
}

export async function listCollections(booksRoot: string): Promise<CollectionSummary[]> {
  await fs.mkdir(booksRoot, { recursive: true })
  const entries = await fs.readdir(booksRoot, { withFileTypes: true })
  const collections: CollectionSummary[] = []

  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const colDir = path.join(booksRoot, entry.name)
    const col = await readJson<CollectionFile | null>(path.join(colDir, 'collection.json'), null)
    if (!col) continue
    const bookKind = await resolveCollectionBookKind(colDir, col)
    const sharedChars = await readEntitiesFromDir(colDir, bookKind)
    collections.push({
      id: col.id,
      title: col.title,
      subtitle: col.subtitle,
      description: col.description,
      bookKind,
      updatedAt: col.updatedAt,
      tomes: [...(col.tomes || [])].sort((a, b) => a.order - b.order),
      sharedCharacterCount: sharedChars.length,
    })
  }

  return collections.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export async function createCollection(
  booksRoot: string,
  input: {
    title: string
    subtitle?: string
    description?: string
    bookKind?: 'fiction' | 'nonfiction'
  },
): Promise<{ id: string }> {
  const id = slugifyId(input.title)
  const colDir = resolveCollectionDir(booksRoot, id)
  const now = new Date().toISOString()
  const bookKind = input.bookKind === 'nonfiction' ? 'nonfiction' : 'fiction'
  const col: CollectionFile = {
    id,
    title: input.title.trim(),
    subtitle: input.subtitle?.trim() || '',
    description: input.description?.trim() || '',
    bookKind,
    createdAt: now,
    updatedAt: now,
    tomes: [],
  }

  await fs.mkdir(path.join(colDir, 'tomes'), { recursive: true })
  await writeJson(path.join(colDir, 'collection.json'), col)
  await writeJson(path.join(colDir, entityFileNameForBookKind(bookKind)), [])
  await ensureBookGitRepo(colDir)
  return { id }
}

/**
 * Safely promotes an existing standalone book into a Collection's first Tome,
 * unifying its internal Git history at the collection root.
 */
export async function promoteBookToCollection(
  booksRoot: string,
  bookId: string,
  input: { title: string; subtitle?: string; description?: string; tomeLabel?: string },
): Promise<{ collectionId: string; bookId: string }> {
  const loc = await resolveBookLocation(booksRoot, bookId)
  if (loc.collectionId) {
    throw new Error(`O livro "${bookId}" já faz parte da coleção "${loc.collectionId}".`)
  }
  const meta = await readJson<BookMetaFile | null>(path.join(loc.bookDir, 'book.json'), null)
  if (!meta) {
    throw new Error(`Livro "${bookId}" não encontrado.`)
  }

  // Record final snapshot on standalone book before moving
  await recordBookSnapshot(loc.bookDir, 'pre-migration: snapshot before moving to collection')

  const colId = slugifyId(input.title)
  const colDir = resolveCollectionDir(booksRoot, colId)
  const tomesDir = path.join(colDir, 'tomes')
  const targetBookDir = path.join(tomesDir, meta.id)
  const sameSlug = path.resolve(colDir) === path.resolve(loc.bookDir)

  if (!sameSlug) {
    const targetExists = await fs
      .access(colDir)
      .then(() => true)
      .catch(() => false)
    if (targetExists) {
      throw new Error(`Já existe uma pasta ou coleção chamada "${colId}". Escolha outro nome.`)
    }
  }

  // Stage through a sibling temp dir so promoting with the same slug (e.g. a-arte-da-escuta)
  // never tries to rename a directory into itself (EINVAL).
  const stagingDir = path.join(booksRoot, `.gw-promote-${meta.id}-${Date.now()}`)
  await fs.rename(loc.bookDir, stagingDir)

  try {
    await fs.mkdir(tomesDir, { recursive: true })
    await fs.rename(stagingDir, targetBookDir)
  } catch (err) {
    // Rollback atomically if anything fails during move
    const stagingStillExists = await fs
      .access(stagingDir)
      .then(() => true)
      .catch(() => false)
    if (stagingStillExists) {
      await fs.rm(colDir, { recursive: true, force: true }).catch(() => undefined)
      await fs.rename(stagingDir, loc.bookDir).catch(() => undefined)
    }
    throw err
  }

  // Remove leftover empty nested tomes/ if a previous failed attempt created it
  await fs.rm(path.join(targetBookDir, 'tomes'), { recursive: true, force: true }).catch(() => undefined)

  // Preserve standalone book's full Git history at the collection root
  const oldGitDir = path.join(targetBookDir, '.git')
  const hasOldGit = await fs
    .access(oldGitDir)
    .then(() => true)
    .catch(() => false)
  if (hasOldGit) {
    await fs.rename(oldGitDir, path.join(colDir, '.git'))
  }

  const now = new Date().toISOString()
  const bookKind = meta.bookKind === 'nonfiction' ? 'nonfiction' : 'fiction'
  const col: CollectionFile = {
    id: colId,
    title: input.title.trim(),
    subtitle: input.subtitle?.trim() || '',
    description: input.description?.trim() || '',
    bookKind,
    createdAt: now,
    updatedAt: now,
    tomes: [{ bookId: meta.id, order: 1, ...(input.tomeLabel?.trim() ? { label: input.tomeLabel.trim() } : {}) }],
  }

  await writeJson(path.join(colDir, 'collection.json'), col)
  await writeJson(path.join(colDir, entityFileNameForBookKind(bookKind)), [])
  await recordBookSnapshot(colDir, `migrate: promote ${meta.id} into collection ${colId}`)

  return { collectionId: colId, bookId: meta.id }
}

export async function addTomeToCollection(
  booksRoot: string,
  collectionId: string,
  input: {
    title: string
    subtitle?: string
    author?: string
    description?: string
    targetWords?: number
    label?: string
  },
): Promise<{ collectionId: string; bookId: string; order: number }> {
  const colDir = resolveCollectionDir(booksRoot, collectionId)
  const colPath = path.join(colDir, 'collection.json')
  const col = await readJson<CollectionFile | null>(colPath, null)
  if (!col) throw new Error(`Coleção "${collectionId}" não encontrada.`)

  const bookId = slugifyId(input.title)
  const tomeDir = path.join(colDir, 'tomes', bookId)
  const now = new Date().toISOString()
  const order = col.tomes.reduce((max, t) => Math.max(max, t.order), 0) + 1
  const bookKind = await resolveCollectionBookKind(colDir, col)

  const meta: BookMetaFile = {
    id: bookId,
    title: input.title.trim(),
    subtitle: input.subtitle?.trim() || '',
    author: input.author?.trim() || 'Sérgio Luciano Jr.',
    description: input.description?.trim() || '',
    bookKind,
    targetWords: input.targetWords || 40000,
    createdAt: now,
    updatedAt: now,
    parts: [
      { id: 'pre-textuais', title: 'Pré-textual', order: 1 },
      { id: 'parte-1', title: 'Parte 1', order: 2 },
      { id: 'pos-textuais', title: 'Pós-textual', order: 3 },
    ],
    chapters: [
      {
        id: 'cap-01',
        partId: 'parte-1',
        kind: 'chapter',
        title: 'Capítulo 1',
        status: 'rascunho',
        order: 1,
        file: 'chapters/cap-01.md',
      },
    ],
  }

  await writeJson(path.join(tomeDir, 'book.json'), meta)
  await writeJson(path.join(tomeDir, entityFileNameForBookKind(bookKind)), [])
  await writeJson(path.join(tomeDir, 'illustrations.json'), [])
  await writeJson(path.join(tomeDir, 'tags.json'), {
    categories: defaultTagCategoriesForBookKind(bookKind),
    marks: [],
  })
  await writeFileAtomic(
    path.join(tomeDir, 'chapters/cap-01.md'),
    `# ${meta.title}\n\nComece a escrever aqui...\n`,
  )

  col.tomes.push({
    bookId,
    order,
    label: input.label?.trim() || `Tomo ${order}`,
  })
  col.updatedAt = now
  await writeJson(colPath, col)
  await recordBookSnapshot(colDir, `collection: add tome ${bookId} (#${order})`)

  return { collectionId: col.id, bookId, order }
}

export async function getCollectionOverview(booksRoot: string, collectionId: string) {
  const colDir = resolveCollectionDir(booksRoot, collectionId)
  const col = await readJson<CollectionFile | null>(path.join(colDir, 'collection.json'), null)
  if (!col) return null

  const bookKind = await resolveCollectionBookKind(colDir, col)
  const sharedCharacters = await readEntitiesFromDir(colDir, bookKind)
  const tomes = await Promise.all(
    [...col.tomes]
      .sort((a, b) => a.order - b.order)
      .map(async (tome) => {
        const tomeDir = path.join(colDir, 'tomes', tome.bookId)
        const meta = await readJson<BookMetaFile | null>(path.join(tomeDir, 'book.json'), null)
        let totalWords = 0
        if (meta) {
          for (const ch of meta.chapters) {
            try {
              const content = await fs.readFile(path.join(tomeDir, ch.file), 'utf-8')
              totalWords += countWords(content)
            } catch {
              // ignore missing file
            }
          }
        }
        return {
          ...tome,
          title: meta?.title || tome.bookId,
          chapterCount: meta?.chapters.length || 0,
          totalWords,
        }
      }),
  )

  return {
    ...col,
    tomes,
    sharedCharacterCount: sharedCharacters.length,
    totalWords: tomes.reduce((acc, t) => acc + t.totalWords, 0),
  }
}

export async function searchCollection(
  booksRoot: string,
  collectionId: string,
  query: string,
  lang?: string,
) {
  const colDir = resolveCollectionDir(booksRoot, collectionId)
  const col = await readJson<CollectionFile | null>(path.join(colDir, 'collection.json'), null)
  if (!col) throw new Error(`Coleção "${collectionId}" não encontrada.`)

  const allMatches: Array<{
    bookId: string
    tomeLabel?: string
    chapterId: string
    chapterTitle: string
    paragraphIndex: number
    snippet: string
  }> = []

  for (const tome of [...col.tomes].sort((a, b) => a.order - b.order)) {
    const matches = await searchBook(booksRoot, tome.bookId, query, lang)
    for (const m of matches) {
      allMatches.push({ bookId: tome.bookId, tomeLabel: tome.label, ...m })
      if (allMatches.length >= 50) return allMatches
    }
  }
  return allMatches
}

export async function readCollectionCharacters(booksRoot: string, collectionId: string) {
  const colDir = resolveCollectionDir(booksRoot, collectionId)
  const col = await readJson<CollectionFile | null>(path.join(colDir, 'collection.json'), null)
  const bookKind = col ? await resolveCollectionBookKind(colDir, col) : 'fiction'
  return readEntitiesFromDir(colDir, bookKind)
}

export async function upsertCollectionCharacter(
  booksRoot: string,
  collectionId: string,
  character: Record<string, unknown>,
) {
  const colDir = resolveCollectionDir(booksRoot, collectionId)
  const charId = String(character.id || '').trim()
  if (!charId) throw new Error('Campo "id" é obrigatório.')

  const col = await readJson<CollectionFile | null>(path.join(colDir, 'collection.json'), null)
  const bookKind = col ? await resolveCollectionBookKind(colDir, col) : 'fiction'
  const list = await readEntitiesFromDir(colDir, bookKind)
  const idx = list.findIndex((c) => String(c.id || '') === charId)
  let action: 'inserted' | 'updated' = 'inserted'
  if (idx === -1) {
    list.push(normalizeCharacterRecord(character))
  } else {
    list[idx] = normalizeCharacterRecord({ ...list[idx], ...character })
    action = 'updated'
  }
  await writeJson(path.join(colDir, entityFileNameForBookKind(bookKind)), list)
  await recordBookSnapshot(colDir, `[mcp] upsert_collection_character: ${charId}`)
  return { action, count: list.length }
}

export async function updateCollectionMeta(
  booksRoot: string,
  collectionId: string,
  input: { title?: string; subtitle?: string; description?: string },
) {
  const colDir = resolveCollectionDir(booksRoot, collectionId)
  const colPath = path.join(colDir, 'collection.json')
  const col = await readJson<CollectionFile | null>(colPath, null)
  if (!col) throw new Error(`Coleção "${collectionId}" não encontrada.`)

  const updated: CollectionFile = {
    ...col,
    title: input.title !== undefined && input.title.trim() ? input.title.trim() : col.title,
    subtitle: input.subtitle !== undefined ? input.subtitle.trim() : col.subtitle,
    description: input.description !== undefined ? input.description.trim() : col.description,
    updatedAt: new Date().toISOString(),
  }
  await writeJson(colPath, updated)
  await recordBookSnapshot(colDir, `collection: update metadata (${updated.title})`)
  return updated
}

export async function reorderCollectionBooks(
  booksRoot: string,
  collectionId: string,
  orderedBookIds: string[],
) {
  const colDir = resolveCollectionDir(booksRoot, collectionId)
  const colPath = path.join(colDir, 'collection.json')
  const col = await readJson<CollectionFile | null>(colPath, null)
  if (!col) throw new Error(`Coleção "${collectionId}" não encontrada.`)

  const byId = new Map(col.tomes.map((t) => [t.bookId, t]))
  const next: CollectionTomeRef[] = []
  let order = 1
  for (const id of orderedBookIds) {
    const ref = byId.get(id)
    if (ref) {
      next.push({ ...ref, order: order++ })
      byId.delete(id)
    }
  }
  // Keep any remaining books not listed in orderedBookIds at the end
  for (const ref of byId.values()) {
    next.push({ ...ref, order: order++ })
  }

  col.tomes = next
  col.updatedAt = new Date().toISOString()
  await writeJson(colPath, col)
  await recordBookSnapshot(colDir, `collection: reorder books (${next.map((t) => t.bookId).join(', ')})`)
  return col
}

export async function attachBookToCollection(
  booksRoot: string,
  collectionId: string,
  bookId: string,
  label?: string,
) {
  const colDir = resolveCollectionDir(booksRoot, collectionId)
  const colPath = path.join(colDir, 'collection.json')
  const col = await readJson<CollectionFile | null>(colPath, null)
  if (!col) throw new Error(`Coleção "${collectionId}" não encontrada.`)

  const loc = await resolveBookLocation(booksRoot, bookId)
  if (loc.collectionId) {
    throw new Error(`O livro "${bookId}" já pertence à coleção "${loc.collectionId}".`)
  }
  const collectionKind = await resolveCollectionBookKind(colDir, col)
  const bookMeta = await readJson<BookMetaFile | null>(path.join(loc.bookDir, 'book.json'), null)
  const bookKind = bookMeta?.bookKind === 'nonfiction' ? 'nonfiction' : 'fiction'
  if (bookKind !== collectionKind) {
    throw new Error(
      `Não é possível misturar Ficção e Não-Ficção na mesma coleção (coleção: ${collectionKind}, livro: ${bookKind}).`,
    )
  }

  await recordBookSnapshot(loc.bookDir, `pre-attach: snapshot before joining collection ${collectionId}`)
  const tomesDir = path.join(colDir, 'tomes')
  const targetDir = path.join(tomesDir, bookId)
  await fs.mkdir(tomesDir, { recursive: true })
  await fs.rename(loc.bookDir, targetDir)
  await fs.rm(path.join(targetDir, '.git'), { recursive: true, force: true })

  const order = col.tomes.reduce((max, t) => Math.max(max, t.order), 0) + 1
  col.tomes.push({
    bookId,
    order,
    ...(label?.trim() ? { label: label.trim() } : {}),
  })
  col.updatedAt = new Date().toISOString()
  await writeJson(colPath, col)
  await recordBookSnapshot(colDir, `collection: attach book ${bookId} (#${order})`)
  return { collectionId, bookId, order }
}

export async function detachBookFromCollection(
  booksRoot: string,
  collectionId: string,
  bookId: string,
) {
  const colDir = resolveCollectionDir(booksRoot, collectionId)
  const colPath = path.join(colDir, 'collection.json')
  const col = await readJson<CollectionFile | null>(colPath, null)
  if (!col) throw new Error(`Coleção "${collectionId}" não encontrada.`)

  const idx = col.tomes.findIndex((t) => t.bookId === bookId)
  if (idx === -1) throw new Error(`Livro "${bookId}" não está na coleção "${collectionId}".`)

  const srcBookDir = path.join(colDir, 'tomes', bookId)
  const destBookDir = path.join(booksRoot, sanitizeSegment(bookId))
  const sameSlug = path.resolve(colDir) === path.resolve(destBookDir)

  if (!sameSlug) {
    const destExists = await fs
      .access(destBookDir)
      .then(() => true)
      .catch(() => false)
    if (destExists) {
      throw new Error(`Já existe uma pasta "${bookId}" na raiz de livros.`)
    }
  } else if (col.tomes.length > 1) {
    throw new Error(
      `Não é possível mover "${bookId}" para fora enquanto a coleção usa o mesmo identificador "${collectionId}" com outros livros.`,
    )
  }

  await recordBookSnapshot(colDir, `pre-detach: snapshot before removing ${bookId}`)

  const stagingDir = path.join(booksRoot, `.gw-detach-${bookId}-${Date.now()}`)
  await fs.rename(srcBookDir, stagingDir)

  const remaining = col.tomes
    .filter((t) => t.bookId !== bookId)
    .sort((a, b) => a.order - b.order)
    .map((t, i) => ({ ...t, order: i + 1 }))

  if (sameSlug && remaining.length === 0) {
    // Move unified .git back to the standalone book before removing the empty collection shell
    const colGit = path.join(colDir, '.git')
    const hasColGit = await fs
      .access(colGit)
      .then(() => true)
      .catch(() => false)
    if (hasColGit) {
      await fs.rename(colGit, path.join(stagingDir, '.git'))
    }
    await fs.rm(colDir, { recursive: true, force: true })
    await fs.rename(stagingDir, destBookDir)
    await recordBookSnapshot(destBookDir, `detach: return ${bookId} to standalone book`)
    return { bookId, removedEmptyCollection: true }
  }

  await fs.rename(stagingDir, destBookDir)
  col.tomes = remaining
  col.updatedAt = new Date().toISOString()
  await writeJson(colPath, col)
  await recordBookSnapshot(colDir, `collection: detach book ${bookId}`)
  await recordBookSnapshot(destBookDir, `detach: return ${bookId} from collection ${collectionId}`)
  return { bookId, removedEmptyCollection: false }
}
