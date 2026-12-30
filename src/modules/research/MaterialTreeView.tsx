import { useState, type ReactNode } from 'react'
import {
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  FolderInput,
  Pencil,
  Trash2,
} from 'lucide-react'
import type { KnowledgeLayoutAction } from '@ghost/engine'
import {
  AppConfirmDialog,
  AppDialog,
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components'
import type { MaterialTree, MaterialItem, MaterialFolder } from '@/types/book'
import { useI18n } from '@/i18n'

type Edit = { action: 'create' | 'rename' | 'move' | 'remove'; id: string; label: string }
export function MaterialTreeView<T extends MaterialItem>({
  tree,
  files,
  editable,
  busy,
  filtering,
  change,
  toggle,
  children,
}: {
  tree: MaterialTree
  files: T[]
  editable: boolean
  busy: boolean
  filtering: boolean
  change: (action: KnowledgeLayoutAction) => void
  toggle: (item: MaterialItem) => ReactNode
  children: (file: T, move: ReactNode) => ReactNode
}) {
  const en = useI18n().locale === 'en'
  const [closed, setClosed] = useState<string[]>([])
  const [edit, setEdit] = useState<Edit>()
  const [name, setName] = useState('')
  const [destination, setDestination] = useState('root')
  const [drag, setDrag] = useState<string>()
  const [over, setOver] = useState<string>()
  const rootName =
    tree.scope === 'book' ? (en ? 'This book' : 'Este livro') : en ? 'Collection' : 'Coleção'
  const labels = {
    create: en ? 'New folder' : 'Nova pasta',
    rename: en ? 'Rename folder' : 'Renomear pasta',
    move: en ? 'Move to folder' : 'Mover para pasta',
    remove: en ? 'Remove folder' : 'Remover pasta',
  }
  const folders = new Map(tree.folders.map((f) => [f.folderId, f]))
  const items = new Map(files.filter((f) => f.scope === tree.scope).map((f) => [f.path, f]))
  const parents = new Map(
    Object.entries(tree.children).flatMap(([parent, ids]) =>
      ids.map((id) => [id, parent] as const),
    ),
  )
  const targets: { label: string; value: string }[] = []
  function destinations(id: string, path: string) {
    if (edit?.action === 'move' && edit.id === id) return
    targets.push({ label: path, value: id })
    for (const child of tree.children[id] ?? []) {
      const folder = folders.get(child)
      if (folder) destinations(child, path + ' / ' + folder.path)
    }
  }
  destinations('root', rootName)
  function action(kind: Edit['action'], id: string, label: string, icon: ReactNode) {
    if (!editable) return null
    return (
      <Button
        type="button"
        size="sm"
        variant="ghost"
        title={labels[kind]}
        aria-label={labels[kind] + ' · ' + label}
        disabled={busy}
        onClick={() => {
          setName(kind === 'rename' ? label : '')
          setDestination(parents.get(id) ?? 'root')
          setEdit({ action: kind, id, label })
        }}
      >
        {icon}
        {kind === 'create' && id === 'root' && labels.create}
      </Button>
    )
  }
  function submit() {
    if (!edit) return
    const { id, action } = edit
    if (action === 'create') change({ action, parentId: id, name })
    if (action === 'rename') change({ action, id, name })
    if (action === 'move') change({ action, id, parentId: destination })
    if (action === 'remove') change({ action, id })
    setClosed((old) => old.filter((key) => key !== (action === 'move' ? destination : id)))
    setEdit(undefined)
  }
  function draggable(id: string) {
    return {
      draggable: editable && !busy,
      onDragStart: () => setDrag(id),
      onDragEnd: () => {
        setDrag(undefined)
        setOver(undefined)
      },
    }
  }
  function branch(folder: MaterialFolder): { count: number; node: ReactNode } {
    const id = folder.folderId
    const root = id === 'root'
    const title = root ? rootName : folder.path
    const open = filtering || !closed.includes(id)
    let count = 0
    const ids = [...(tree.children[id] ?? [])]
    if (root) ids.push(...[...items.keys()].filter((key) => !parents.has(key)))
    const nodes = ids.map((child) => {
      const sub = folders.get(child)
      if (sub) {
        const result = branch(sub)
        count += result.count
        return result.node
      }
      const file = items.get(child)
      if (!file) return null
      count++
      return (
        <div key={child} {...draggable(child)}>
          {children(
            file,
            tree.folders.length > 0 && action('move', child, file.label ?? child, <FolderInput />),
          )}
        </div>
      )
    })
    if (filtering && !count) return { count, node: null }
    return {
      count,
      node: (
        <div key={id} className={root ? 'rounded-xl border overflow-hidden' : 'border-l ml-3'}>
          <div
            {...(root ? {} : draggable(id))}
            className={
              'flex flex-wrap items-center gap-1 px-2 py-1.5 ' +
              (over === id ? 'bg-primary/15' : 'bg-muted/40')
            }
            onDragOver={(e) => {
              if (drag && drag !== id) {
                e.preventDefault()
                setOver(id)
              }
            }}
            onDrop={(e) => {
              if (drag && drag !== id) {
                e.preventDefault()
                change({ action: 'move', id: drag, parentId: id })
                setOver(undefined)
                setDrag(undefined)
                setClosed((old) => old.filter((k) => k !== id))
              }
            }}
          >
            <button
              type="button"
              aria-expanded={open}
              disabled={filtering}
              className="flex items-center min-w-24 flex-1 gap-2 text-left text-sm font-medium py-1"
              onClick={() =>
                setClosed((old) => (open ? [...old, id] : old.filter((k) => k !== id)))
              }
            >
              <ChevronRight className={'size-4 shrink-0 ' + (open ? 'rotate-90' : '')} />
              {open ? (
                <FolderOpen className="size-4 shrink-0" />
              ) : (
                <Folder className="size-4 shrink-0" />
              )}
              <span className="truncate">{title}</span>
              <span className="text-xs text-muted-foreground">{count}</span>
            </button>
            {toggle({ ...folder, path: title })}
            {action('create', id, title, <FolderPlus />)}
            {!root && (
              <>
                {action('rename', id, title, <Pencil />)}
                {action('move', id, title, <FolderInput />)}
                {action('remove', id, title, <Trash2 />)}
              </>
            )}
          </div>
          {open && <div className="divide-y">{nodes}</div>}
        </div>
      ),
    }
  }
  return (
    <>
      {branch(tree.root).node}
      <AppDialog
        open={!!edit && edit.action !== 'remove'}
        onOpenChange={(v) => {
          if (!v) setEdit(undefined)
        }}
        title={edit ? labels[edit.action] : ''}
        description={edit?.label}
        maxWidthClass="sm:max-w-md"
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          {edit?.action === 'move' ? (
            <Select
              items={targets}
              value={destination}
              onValueChange={(v) => v && setDestination(v)}
            >
              <SelectTrigger aria-label={labels.move} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {targets.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Label className="flex-col items-start gap-2">
              {en ? 'Folder name' : 'Nome da pasta'}
              <Input
                autoFocus
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Label>
          )}
          <Button type="submit" disabled={busy || (edit?.action !== 'move' && !name.trim())}>
            {en ? 'Save' : 'Salvar'}
          </Button>
        </form>
      </AppDialog>
      <AppConfirmDialog
        open={edit?.action === 'remove'}
        onOpenChange={(v) => {
          if (!v) setEdit(undefined)
        }}
        title={labels.remove + ' · ' + edit?.label}
        description={
          en
            ? 'Items and subfolders move up one level and lose this folder’s restrictions.'
            : 'Os itens e subpastas sobem um nível e deixam de herdar as restrições desta pasta.'
        }
        confirmLabel={labels.remove}
        onConfirm={submit}
      />
    </>
  )
}
