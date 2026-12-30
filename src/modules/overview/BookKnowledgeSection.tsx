import { KnowledgeTrees } from '../research/KnowledgeTrees'
import {
  MaterialFilters,
  matchesAccess,
  audienceSettings,
  type AudienceProps,
} from '../research/MaterialAccess'
import type { LibraryTarget } from '@/lib/library-target'
import { Destination, MoveToCollection } from '../research/CollectionControls'
import { CatalogSearch } from '@/components/CatalogSearch'
import { catalogSearch } from '@/lib/catalog-search'
import { ScrollArea } from '@/components'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Layers,
  Plus,
  Table2,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  AppConfirmDialog,
  AppDialog,
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@/components'
import { useLiveSync } from '@/hooks/use-live-sync'
import { useI18n } from '@/i18n'
import { knowledgeRepository } from '@/lib/knowledge-repository'
import { markLocalMutation } from '@/lib/live-sync'
import { formatRelativeDate } from '@/lib/text-metrics'
import type { KnowledgeFileSummary, MaterialTree } from '@/types/book'

interface BookKnowledgeSectionProps extends AudienceProps {
  bookId: LibraryTarget
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function parseDelimitedRows(content: string, ext: string): string[][] {
  const delimiter = ext === '.tsv' ? '\t' : ','
  return content
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .slice(0, 120)
    .map((line) => {
      const cells: string[] = []
      let current = ''
      let inQuotes = false
      for (let i = 0; i < line.length; i += 1) {
        const ch = line[i]
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"'
            i += 1
          } else {
            inQuotes = !inQuotes
          }
        } else if (ch === delimiter && !inQuotes) {
          cells.push(current.trim())
          current = ''
        } else {
          current += ch
        }
      }
      cells.push(current.trim())
      return cells
    })
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

export function BookKnowledgeSection({
  bookId,
  tomes,
  audience,
  setAudience,
}: BookKnowledgeSectionProps) {
  const { t, locale } = useI18n()
  const [trees, setTrees] = useState<MaterialTree[]>([])
  const [files, setFiles] = useState<KnowledgeFileSummary[]>([])
  const [hasCollection, setHasCollection] = useState(false)
  const collectionOnly = typeof bookId !== 'string'
  const [destination, setDestination] = useState<KnowledgeFileSummary['scope']>(
    collectionOnly ? 'collection' : 'book',
  )
  const [filter, setFilter] = useState('all')
  const { volume, future } = audienceSettings(audience)
  const request = useRef(0)
  const [revision, setRevision] = useState<string>()
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [editorOpen, setEditorOpen] = useState(false)
  const [isNewFile, setIsNewFile] = useState(false)
  const [editingPath, setEditingPath] = useState('')
  const [editingScope, setEditingScope] = useState<'book' | 'collection'>('book')
  const [editingContent, setEditingContent] = useState('')
  const [csvPreviewMode, setCsvPreviewMode] = useState(false)
  const [saving, setSaving] = useState(false)

  const [pendingDelete, setPendingDelete] = useState<KnowledgeFileSummary | null>(null)
  const [wordText, setWordText] = useState('')
  const [previewFile, setPreviewFile] = useState<KnowledgeFileSummary | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const refresh = useCallback(
    async (silent = false) => {
      const sequence = ++request.current
      if (!silent) setLoading(true)
      try {
        const res = await knowledgeRepository.manage(bookId, volume)
        if (sequence !== request.current) return
        setTrees(res.trees)
        setFiles(res.files)
        setHasCollection(!collectionOnly && res.hasCollection)
        if (!collectionOnly && !res.hasCollection) setDestination('book')
      } catch (error) {
        setErrorMsg(String(error))
      } finally {
        if (sequence === request.current) setLoading(false)
      }
    },
    [bookId, collectionOnly, volume],
  )

  useEffect(() => {
    void refresh()
  }, [refresh])

  useLiveSync(['knowledge'], () => {
    void refresh(true)
  })

  const filteredFiles = useMemo(() => {
    const matches = catalogSearch(query)
    return files.filter((file) => {
      if (!matches(file.path, file.preview)) return false
      return matchesAccess(file, filter, future)
    })
  }, [files, query, filter, future])

  function openNewDialog() {
    setIsNewFile(true)
    setEditingPath('notas-do-mundo.md')
    setEditingScope(destination)
    setRevision(undefined)
    setEditingContent('')
    setCsvPreviewMode(false)
    setErrorMsg(null)
    setEditorOpen(true)
  }

  async function openExistingFile(file: KnowledgeFileSummary) {
    setErrorMsg(null)
    if (file.ext === '.pdf') {
      setPreviewFile(file)
      return
    }
    try {
      const detail = await knowledgeRepository.read(bookId, file.path, file.scope)
      if (file.ext === '.doc' || file.ext === '.docx') {
        setWordText(detail.content)
        setPreviewFile(file)
        return
      }
      setIsNewFile(false)
      setEditingPath(detail.path)
      setEditingScope(detail.scope)
      setRevision(detail.updatedAt)
      setEditingContent(detail.content)
      setCsvPreviewMode(detail.ext === '.csv' || detail.ext === '.tsv')
      setEditorOpen(true)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('knowledge.loadError'))
    }
  }

  async function handleSaveFile(event: React.FormEvent) {
    event.preventDefault()
    if (!editingPath.trim()) return
    setSaving(true)
    setErrorMsg(null)
    try {
      markLocalMutation()
      await knowledgeRepository.save(
        bookId,
        editingPath.trim(),
        editingContent,
        editingScope,
        isNewFile ? { createOnly: true } : { expectedRevision: revision },
      )
      markLocalMutation()
      setEditorOpen(false)
      await refresh(true)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('knowledge.saveError'))
    } finally {
      setSaving(false)
    }
  }

  async function handleUploadFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const list = event.target.files
    if (!list || list.length === 0 || saving) return
    setSaving(true)
    setErrorMsg(null)
    try {
      markLocalMutation()
      for (const file of Array.from(list)) {
        if (/\.(pdf|docx?)$/i.test(file.name)) {
          if (file.size > 25 * 1024 * 1024)
            throw Error(locale === 'en' ? 'The file exceeds 25 MB.' : 'O arquivo excede 25 MB.')
          const buf = await file.arrayBuffer()
          const base64 = arrayBufferToBase64(buf)
          await knowledgeRepository.saveBase64(bookId, file.name, base64, destination, {
            createOnly: true,
          })
        } else {
          const text = await file.text()
          await knowledgeRepository.save(bookId, file.name, text, destination, { createOnly: true })
        }
      }
      markLocalMutation()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('knowledge.saveError'))
    } finally {
      await refresh(true)
      setSaving(false)
      event.target.value = ''
    }
  }

  async function updateMaterial(action: () => Promise<unknown>) {
    setSaving(true)
    setErrorMsg(null)
    try {
      await action()
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : t('knowledge.saveError'))
    } finally {
      await refresh(true)
      setSaving(false)
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return
    try {
      markLocalMutation()
      await knowledgeRepository.remove(
        bookId,
        pendingDelete.path,
        pendingDelete.scope,
        pendingDelete.updatedAt,
      )
      markLocalMutation()
      setPendingDelete(null)
      await refresh(true)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('knowledge.saveError'))
    }
  }

  const isDelimited = editingPath.endsWith('.csv') || editingPath.endsWith('.tsv')
  const tableRows = useMemo(
    () =>
      isDelimited && csvPreviewMode
        ? parseDelimitedRows(editingContent, editingPath.endsWith('.tsv') ? '.tsv' : '.csv')
        : [],
    [isDelimited, csvPreviewMode, editingContent, editingPath],
  )

  const filtering = !!query.trim() || filter !== 'all'
  return (
    <div className="space-y-4">
      <Card className="editorial-sheet">
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <FolderOpen className="text-primary size-4" />
                <h3 className="font-serif text-xl font-semibold">{t('knowledge.title')}</h3>
              </div>
              <p className="text-muted-foreground max-w-2xl text-xs leading-relaxed">
                {t('knowledge.subtitle')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.docx,.doc,.txt,.md,.csv,.tsv,.json,.yaml,.yml,.xml,.log"
                className="hidden"
                onChange={(e) => void handleUploadFiles(e)}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                disabled={saving || loading}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="size-3.5" />
                {t('knowledge.upload')}
              </Button>
              <Button
                type="button"
                size="sm"
                className="gap-1.5 text-xs"
                disabled={saving || loading}
                onClick={openNewDialog}
              >
                <Plus className="size-3.5" />
                {t('knowledge.newFile')}
              </Button>
            </div>
          </div>

          {hasCollection && (
            <Destination value={destination} change={setDestination} disabled={saving} />
          )}
          {errorMsg && !editorOpen && (
            <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {trees.length > 0 && (
            <MaterialFilters
              shared={hasCollection}
              tomes={tomes}
              audience={audience}
              select={setAudience}
              filter={filter}
              change={setFilter}
              disabled={saving || loading}
            />
          )}
          {files.length > 0 && (
            <div className="relative">
              <CatalogSearch
                value={query}
                change={setQuery}
                label={t('knowledge.searchPh')}
                count={filteredFiles.length}
                total={files.length}
              />
            </div>
          )}

          {loading ? (
            <p className="text-muted-foreground py-8 text-center text-xs">{t('common.loading')}</p>
          ) : filtering && filteredFiles.length === 0 ? (
            <div className="bg-surface/40 flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-10 text-center">
              <FolderOpen className="text-muted-foreground size-6" />
              <p className="text-muted-foreground max-w-md text-xs leading-relaxed">
                {files.length === 0 ? t('knowledge.empty') : t('knowledge.emptySearch')}
              </p>
            </div>
          ) : (
            <KnowledgeTrees
              target={bookId}
              section="materials"
              trees={trees}
              items={filteredFiles}
              volume={volume}
              future={future}
              busy={saving}
              filtering={filtering}
              update={updateMaterial}
            >
              {(file, move, toggle) => {
                const isTable = file.ext === '.csv' || file.ext === '.tsv'
                const isPdf = file.ext === '.pdf'
                return (
                  <div
                    key={`${file.scope}:${file.path}`}
                    className="hover:bg-accent/35 flex flex-wrap items-start justify-between gap-2 p-3 transition-colors"
                  >
                    <button
                      type="button"
                      disabled={!collectionOnly && file.access?.active === false}
                      onClick={() => void openExistingFile(file)}
                      className="flex min-w-36 flex-1 cursor-pointer items-start gap-3 text-left"
                    >
                      {isTable ? (
                        <FileSpreadsheet className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : isPdf ? (
                        <FileText className="mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                      ) : (
                        <FileText className="text-primary mt-0.5 size-4 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold [overflow-wrap:anywhere]">
                            {file.path}
                          </span>
                          <Badge
                            variant="outline"
                            className={`text-xs uppercase ${
                              isPdf
                                ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                : ''
                            }`}
                          >
                            {file.ext.replace('.', '')}
                          </Badge>
                          {file.scope === 'collection' && (
                            <Badge variant="secondary" className="gap-1 text-xs">
                              <Layers className="size-3" />
                              {t('inspector.collectionBadge')}
                            </Badge>
                          )}
                          <span className="text-muted-foreground text-xs">
                            {formatBytes(file.sizeBytes)} ·{' '}
                            {formatRelativeDate(file.updatedAt, locale)}
                          </span>
                        </div>
                        {file.preview && (
                          <p className="text-muted-foreground truncate text-xs">{file.preview}</p>
                        )}
                      </div>
                    </button>

                    {toggle}
                    {move}
                    {hasCollection && file.scope === 'book' && (
                      <MoveToCollection
                        name={file.path}
                        disabled={saving || !file.access?.active}
                        move={() =>
                          updateMaterial(() => knowledgeRepository.moveToCollection(bookId, file))
                        }
                      />
                    )}
                    <button
                      type="button"
                      disabled={saving || (!collectionOnly && file.access?.active === false)}
                      onClick={() => setPendingDelete(file)}
                      className="text-muted-foreground hover:text-destructive shrink-0 cursor-pointer p-1"
                      title={t('common.delete')}
                      aria-label={t('common.delete') + ' ' + file.path}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                )
              }}
            </KnowledgeTrees>
          )}
        </CardContent>
      </Card>

      {/* File Viewer / Editor Dialog */}
      <AppDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        title={isNewFile ? t('knowledge.newFileTitle') : editingPath}
        description={t('knowledge.editorDesc')}
        maxWidthClass="sm:max-w-3xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditorOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="knowledge-form" disabled={saving || !editingPath.trim()}>
              {saving ? t('common.loading') : t('common.saveChanges')}
            </Button>
          </>
        }
      >
        <form id="knowledge-form" onSubmit={handleSaveFile} className="space-y-3.5">
          {errorMsg && (
            <p role="alert" className="text-sm text-destructive">
              {errorMsg}
            </p>
          )}
          {!isNewFile && editingScope === 'collection' && (
            <p className="text-sm text-muted-foreground">
              {locale === 'en'
                ? 'Edits affect all volumes with access.'
                : 'As alterações valem para todos os volumes com acesso.'}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
            <div className="space-y-1.5">
              <Label htmlFor="knowledge-path">{t('knowledge.pathLabel')}</Label>
              <Input
                id="knowledge-path"
                value={editingPath}
                onChange={(e) => setEditingPath(e.target.value)}
                disabled={!isNewFile}
                placeholder={t('labels.eGTimelineCsvOr')}
                className="font-mono text-xs"
                required
              />
            </div>

            {hasCollection && (
              <div className="space-y-1.5">
                <Label>{t('threads.threadScopeLabel')}</Label>
                <Select
                  value={editingScope}
                  onValueChange={(v) => setEditingScope(v as 'book' | 'collection')}
                  disabled={!isNewFile}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="book">{t('threads.scopeBook')}</SelectItem>
                    <SelectItem value="collection">{t('threads.scopeCollection')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {isDelimited && (
            <div className="flex items-center justify-end">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 gap-1.5 text-xs"
                onClick={() => setCsvPreviewMode((v) => !v)}
              >
                <Table2 className="size-3.5" />
                {csvPreviewMode ? t('knowledge.editRaw') : t('knowledge.previewTable')}
              </Button>
            </div>
          )}

          {isDelimited && csvPreviewMode && tableRows.length > 0 ? (
            <ScrollArea orientation="both" className="min-h-0 max-h-96">
              <div className="rounded-lg border">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-surface/80 border-b">
                    <tr>
                      {tableRows[0].map((cell, idx) => (
                        <th key={idx} className="px-3 py-2 font-semibold">
                          {cell}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {tableRows.slice(1).map((row, rIdx) => (
                      <tr key={rIdx}>
                        {tableRows[0].map((_, cIdx) => (
                          <td key={cIdx} className="px-3 py-1.5 align-top">
                            {row[cIdx] || ''}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ScrollArea>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="knowledge-content">{t('knowledge.contentLabel')}</Label>
              <Textarea
                id="knowledge-content"
                value={editingContent}
                onChange={(e) => setEditingContent(e.target.value)}
                rows={14}
                className="font-mono text-xs leading-relaxed"
                placeholder={t('knowledge.contentPh')}
              />
            </div>
          )}
        </form>
      </AppDialog>

      {/* Read-only PDF and Word references */}
      <AppDialog
        open={Boolean(previewFile)}
        onOpenChange={(next) => !next && setPreviewFile(null)}
        title={previewFile?.name || 'PDF'}
        description={
          previewFile ? `${previewFile.path} · ${formatBytes(previewFile.sizeBytes)}` : undefined
        }
        maxWidthClass="max-w-4xl"
        scrollable={false}
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            {previewFile && (
              <a
                href={knowledgeRepository.getRawUrl(bookId, previewFile.path, previewFile.scope)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary inline-flex items-center gap-1.5 text-xs font-medium hover:underline"
              >
                <ExternalLink className="size-3.5" />
                {previewFile.ext === '.pdf'
                  ? locale === 'en'
                    ? 'Open in new tab'
                    : 'Abrir em nova aba'
                  : locale === 'en'
                    ? 'Download original Word file'
                    : 'Baixar Word original'}
              </a>
            )}
            <Button variant="outline" onClick={() => setPreviewFile(null)}>
              {t('common.close')}
            </Button>
          </div>
        }
      >
        {previewFile && previewFile.ext !== '.pdf' ? (
          <ScrollArea className="h-[65vh]">
            <article className="mx-auto max-w-prose px-4 py-3 font-serif leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
              {wordText}
            </article>
          </ScrollArea>
        ) : (
          previewFile && (
            <iframe
              src={knowledgeRepository.getRawUrl(bookId, previewFile.path, previewFile.scope)}
              title={previewFile.name}
              className="h-[70vh] w-full rounded-lg border bg-white"
            />
          )
        )}
      </AppDialog>

      <AppConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(next) => !next && setPendingDelete(null)}
        title={t('knowledge.deleteTitle')}
        description={
          t('knowledge.deleteDesc', { path: pendingDelete?.path || '' }) +
          (pendingDelete?.scope === 'collection'
            ? locale === 'en'
              ? ' This removes it from all volumes.'
              : ' Todos os volumes perderão o acesso.'
            : '')
        }
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}
