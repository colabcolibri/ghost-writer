import { sha256, KnowledgeLayoutStore, inheritedVisibility, groupVisibilityId } from '@ghost/engine'
import fs from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import { writeJson } from './book-service.ts'
import type { CollectionFile } from './collection-service.ts'
import type { LibraryLocation } from './library-location.ts'

export class KnowledgeConflict extends Error {}
const rule = z.object({
  path: z.string(),
  enabled: z.boolean(),
  defaultActive: z.boolean(),
  exceptions: z.array(z.string()),
})
export type KnowledgeRule = z.infer<typeof rule>
const scope = z.enum(['book', 'collection'])
const section = z.enum(['materials', 'research', 'sources']).default('materials')
const folder = z.union([z.literal('root'), z.uuid()])
export const accessCommand = z
  .object({
    section,
    scope: scope.default('collection'),
    path: z.string().min(1),
    folderId: folder.optional(),
    expectedRevision: z.string().min(1),
    expectedAccess: z.string(),
    active: z.boolean(),
    bookId: z.string().min(1).optional(),
    future: z.boolean().optional(),
  })
  .strict()
export const layoutCommand = z.object({
  section,
  scope,
  change: z.discriminatedUnion('action', [
    z.object({ action: z.literal('create'), name: z.string(), parentId: folder.optional() }),
    z.object({ action: z.literal('rename'), name: z.string(), id: z.uuid() }),
    z.object({
      action: z.literal('move'),
      id: z.string().min(1),
      parentId: folder.optional(),
      beforeId: z.string().optional(),
    }),
    z.object({ action: z.literal('remove'), id: z.uuid() }),
  ]),
})

type Location = Pick<LibraryLocation, 'bookDir' | 'collectionDir'>
const key = (name: string) => name.normalize('NFC').toLowerCase()
export const folderKey = (id: string) => groupVisibilityId({ kind: 'folder', id })

async function localRules(file: string) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
}

export async function knowledgeAccess(
  loc: Location,
  area: z.infer<typeof scope>,
  volume?: string,
  kind: z.infer<typeof section> = 'materials',
) {
  const local = area === 'book'
  const dir = local ? loc.bookDir : loc.collectionDir
  if (!dir) throw Error('Acervo indisponível.')
  const prefix = kind === 'materials' ? '' : kind + ':'
  const ruleKey = (name: string) => key(prefix + name)
  const layoutDir = prefix ? path.join(dir, '.' + kind) : dir
  if (prefix) {
    const stat = await fs.lstat(layoutDir).catch((error) => {
      if (error.code !== 'ENOENT') throw error
    })
    if (stat && !stat.isDirectory()) throw Error('Pasta de organização inválida.')
  }
  const store = new KnowledgeLayoutStore(layoutDir)
  const layout = await store.read()
  const file = path.join(dir, local ? '.knowledge-access.json' : 'collection.json')
  const collection: CollectionFile | undefined = local
    ? undefined
    : JSON.parse(await fs.readFile(file, 'utf8'))
  if (volume && (loc.bookDir || !collection?.tomes.some((t) => t.bookId === volume)))
    throw Error('Volume inválido.')
  const data = local ? await localRules(file) : (collection?.knowledgeAccess ?? [])
  const rules = new Map(
    rule
      .array()
      .parse(data)
      .map((r) => [key(r.path), r]),
  )
  const book = !local && loc.bookDir ? path.basename(loc.bookDir) : volume
  function own(name: string, id = book) {
    const current = rules.get(ruleKey(name))
    const enabled = current?.enabled ?? true
    const defaultActive = current?.defaultActive ?? true
    const selected =
      !id || defaultActive !== !!current?.exceptions.some((item) => key(item) === key(id))
    return {
      enabled,
      active: enabled && selected,
      defaultActive,
      revision: current ? sha256(JSON.stringify(current)) : '',
    }
  }
  const hidden = new Set(
    layout.folders.map((f) => folderKey(f.id)).filter((name) => !own(name).active),
  )
  const inherited = new Map(
    [...inheritedVisibility(layout, hidden)].map(([id, parent]) => [key(id), parent]),
  )
  const rootKey = folderKey('root')
  function status(name: string) {
    const id = name.startsWith('group:folder:') ? name.slice('group:folder:'.length) : name
    const blockedBy = name !== rootKey && !own(rootKey).active ? 'root' : inherited.get(key(id))
    const state = own(name)
    return { ...state, active: state.active && !blockedBy, blockedBy }
  }
  function check(name: string) {
    if (loc.bookDir && !status(name).active)
      throw Error(
        kind === 'materials'
          ? 'Material desativado para este livro.'
          : 'Item desativado para este livro.',
      )
  }
  async function persist() {
    const entries = [...rules.values()]
    await writeJson(file, collection ? { ...collection, knowledgeAccess: entries } : entries)
  }
  async function change(name: string, input: z.infer<typeof accessCommand>) {
    if ((loc.bookDir && (input.bookId || input.future)) || (input.bookId && input.future))
      throw Error('Destino inválido.')
    const id = book ?? input.bookId
    const current = own(name, id)
    if (current.revision !== input.expectedAccess)
      throw new KnowledgeConflict('O acesso mudou. Atualize antes de continuar.')
    const next = rules.get(ruleKey(name)) ?? {
      path: prefix + name,
      enabled: true,
      defaultActive: true,
      exceptions: [] as string[],
    }
    if (id) {
      if (!current.enabled || !collection?.tomes.some((t) => t.bookId === id))
        throw Error('Confira a coleção e o volume selecionado.')
      next.exceptions = next.exceptions.filter((item) => item !== id)
      if (input.active !== next.defaultActive) next.exceptions.push(id)
    } else if (input.future && collection) {
      next.exceptions = collection.tomes
        .map((t) => t.bookId)
        .filter((book) => (next.defaultActive !== next.exceptions.includes(book)) !== input.active)
      next.defaultActive = input.active
    } else next.enabled = input.active
    if (next.enabled && next.defaultActive && !next.exceptions.length) rules.delete(ruleKey(name))
    else rules.set(ruleKey(name), next)
    await persist()
  }
  const revision = sha256(JSON.stringify(layout))
  function describeFolder(id: string, name: string) {
    return {
      folderId: id,
      path: name,
      scope: area,
      updatedAt: revision,
      access: status(folderKey(id)),
    }
  }
  return {
    status,
    check,
    change,
    store,
    revision,
    tree: {
      scope: area,
      children: layout.children,
      root: describeFolder('root', area),
      folders: layout.folders.map((f) => describeFolder(f.id, f.name)),
    },
    async forget(name: string) {
      if (rules.delete(ruleKey(name))) await persist()
      if (!name.startsWith('group:folder:')) await store.replaceReference(name)
    },
  }
}
