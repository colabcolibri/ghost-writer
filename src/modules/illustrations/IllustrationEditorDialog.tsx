import { useEffect, useState } from 'react'
import { Image as ImageIcon } from 'lucide-react'
import {
  AppDialog,
  AppReferencePicker,
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components'
import { useI18n } from '@/i18n'
import { cn } from '@ghost/ui'
import type {
  BookAsset,
  BookChapter,
  BookIllustration,
  CharacterProfile,
  IllustrationAspect,
  IllustrationStatus,
} from '@/types/book'
import {
  ILLUSTRATION_ASPECT_OPTIONS,
  ILLUSTRATION_PLACEMENT_OPTIONS,
  ILLUSTRATION_STATUS_META,
  normalizePlacementValue,
} from './illustration-meta'

interface IllustrationEditorDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialItem: BookIllustration | null
  orderedChapters: BookChapter[]
  characters: CharacterProfile[]
  assets: BookAsset[]
  references: BookAsset[]
  onSubmit: (values: {
    title: string
    chapterId?: string
    placement?: string
    status: IllustrationStatus
    aspectRatio: IllustrationAspect
    description: string
    characterIds: string[]
    referenceFiles: string[]
    assetName?: string
    promptNotes?: string
  }) => Promise<void>
}

export function IllustrationEditorDialog({
  open,
  onOpenChange,
  initialItem,
  orderedChapters,
  characters,
  assets,
  references,
  onSubmit,
}: IllustrationEditorDialogProps) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'

  const [tab, setTab] = useState<'scene' | 'art'>('scene')
  const [title, setTitle] = useState('')
  const [chapterId, setChapterId] = useState('none')
  const [placement, setPlacement] = useState('center')
  const [status, setStatus] = useState<IllustrationStatus>('planejada')
  const [aspectRatio, setAspectRatio] = useState<IllustrationAspect>('3:4')
  const [description, setDescription] = useState('')
  const [characterIds, setCharacterIds] = useState<string[]>([])
  const [referenceFiles, setReferenceFiles] = useState<string[]>([])
  const [assetName, setAssetName] = useState('')
  const [promptNotes, setPromptNotes] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setTab('scene')
    if (initialItem) {
      setTitle(initialItem.title || '')
      setChapterId(initialItem.chapterId || 'none')
      setPlacement(normalizePlacementValue(initialItem.placement))
      setStatus(initialItem.status || 'planejada')
      setAspectRatio(initialItem.aspectRatio || '3:4')
      setDescription(initialItem.description || '')
      setCharacterIds(initialItem.characterIds ?? [])
      setReferenceFiles(initialItem.referenceFiles ?? [])
      setAssetName(initialItem.assetName || '')
      setPromptNotes(initialItem.promptNotes || '')
    } else {
      setTitle('')
      setChapterId(orderedChapters[0]?.id || 'none')
      setPlacement('center')
      setStatus('planejada')
      setAspectRatio('3:4')
      setDescription('')
      setCharacterIds([])
      setReferenceFiles([])
      setAssetName('')
      setPromptNotes('')
    }
  }, [open, initialItem, orderedChapters])

  function toggleChar(id: string) {
    setCharacterIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  async function handleFormSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!title.trim() || saving) return
    setSaving(true)
    try {
      await onSubmit({
        title: title.trim(),
        chapterId: chapterId === 'none' ? undefined : chapterId,
        placement: placement.trim() || 'center',
        status,
        aspectRatio,
        description: description.trim(),
        characterIds,
        referenceFiles,
        assetName: assetName.trim() || undefined,
        promptNotes: promptNotes.trim() || undefined,
      })
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  const selectedAsset = assetName ? assets.find((a) => a.name === assetName) : undefined
  const isKnownPlacement = ILLUSTRATION_PLACEMENT_OPTIONS.some((opt) => opt.value === placement)

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={initialItem ? t('illustrations.dialogEditTitle') : t('illustrations.dialogNewTitle')}
      description={t('illustrations.dialogDesc')}
      maxWidthClass="max-w-2xl"
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="illustration-editor-form" disabled={!title.trim() || saving}>
            {t('illustrations.saveButton')}
          </Button>
        </>
      }
    >
      <form id="illustration-editor-form" onSubmit={(e) => void handleFormSubmit(e)} className="space-y-4">
        <Tabs value={tab} onValueChange={(v) => setTab(v as 'scene' | 'art')}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="scene">
              {isEn ? 'Scene & Layout' : 'Cena & Posição'}
            </TabsTrigger>
            <TabsTrigger value="art">
              {isEn ? 'Cast, Refs & Artwork' : 'Elenco, Referências & Arte'}
              {(characterIds.length > 0 || referenceFiles.length > 0 || assetName) && (
                <span className="bg-primary/15 text-primary ml-1.5 rounded-full px-1.5 py-0.2 text-[10px] font-semibold">
                  {characterIds.length + referenceFiles.length + (assetName ? 1 : 0)}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: SCENE & LAYOUT */}
          <TabsContent value="scene" className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ilu-title">{t('illustrations.fieldTitle')}</Label>
              <Input
                id="ilu-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('illustrations.fieldTitlePh')}
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="min-w-0 space-y-1.5">
                <Label>{t('illustrations.fieldChapter')}</Label>
                <Select value={chapterId} onValueChange={(v) => v !== null && setChapterId(v)}>
                  <SelectTrigger className="w-full min-w-0 [&>span]:truncate">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-w-[360px]">
                    <SelectItem value="none">{t('illustrations.noChapter')}</SelectItem>
                    {orderedChapters.map((ch) => (
                      <SelectItem key={ch.id} value={ch.id}>
                        <span className="block truncate">{ch.title}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="min-w-0 space-y-1.5">
                <Label>{t('illustrations.fieldPlacement')}</Label>
                <Select value={placement} onValueChange={(v) => v !== null && setPlacement(v)}>
                  <SelectTrigger className="w-full min-w-0 [&>span]:truncate">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ILLUSTRATION_PLACEMENT_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {isEn ? opt.labelEn : opt.labelPt}
                      </SelectItem>
                    ))}
                    {!isKnownPlacement && placement && (
                      <SelectItem value={placement}>{placement}</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="min-w-0 space-y-1.5">
                <Label>{t('illustrations.fieldStatus')}</Label>
                <Select value={status} onValueChange={(v) => setStatus(v as IllustrationStatus)}>
                  <SelectTrigger className="w-full min-w-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(ILLUSTRATION_STATUS_META).map(([key, metaItem]) => (
                      <SelectItem key={key} value={key}>
                        <span className="inline-flex items-center gap-1.5">
                          <span className={`size-1.5 rounded-full ${metaItem.dotClass}`} />
                          {t(metaItem.labelKey)}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="min-w-0 space-y-1.5">
                <Label>{t('illustrations.fieldAspect')}</Label>
                <Select
                  value={aspectRatio}
                  onValueChange={(v) => setAspectRatio(v as IllustrationAspect)}
                >
                  <SelectTrigger className="w-full min-w-0 [&>span]:truncate">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ILLUSTRATION_ASPECT_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {t(opt.labelKey)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ilu-desc">{t('illustrations.fieldDescription')}</Label>
              <Textarea
                id="ilu-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('illustrations.fieldDescriptionPh')}
              />
            </div>
          </TabsContent>

          {/* TAB 2: CAST, REFS & ARTWORK */}
          <TabsContent value="art" className="mt-4 space-y-4">
            {characters.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>{t('illustrations.fieldCharacters')}</Label>
                  {characterIds.length > 0 && (
                    <span className="text-muted-foreground text-[11px]">
                      {characterIds.length} {isEn ? 'selected' : 'selecionado(s)'}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {characters.map((ch) => {
                    const selected = characterIds.includes(ch.id)
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => toggleChar(ch.id)}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors cursor-pointer',
                          selected
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-background hover:bg-accent',
                        )}
                      >
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: ch.color || '#8c6b4f' }}
                        />
                        {ch.name}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {references.length > 0 && (
              <div className="space-y-1.5">
                <Label>{t('illustrations.fieldReferences')}</Label>
                <AppReferencePicker
                  references={references}
                  selectedNames={referenceFiles}
                  onChange={setReferenceFiles}
                />
              </div>
            )}

            <div className="space-y-2">
              <Label>{t('illustrations.fieldAsset')}</Label>
              <div className="flex items-center gap-3">
                <div className="bg-muted/30 flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border">
                  {selectedAsset ? (
                    <img
                      src={selectedAsset.url}
                      alt={selectedAsset.name}
                      className="size-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="text-muted-foreground/50 size-5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <Select
                    value={assetName || 'none'}
                    onValueChange={(v) => setAssetName(!v || v === 'none' ? '' : v)}
                  >
                    <SelectTrigger className="w-full min-w-0 [&>span]:truncate">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="max-w-[360px]">
                      <SelectItem value="none">{t('illustrations.noAsset')}</SelectItem>
                      {assets.map((a) => (
                        <SelectItem key={a.name} value={a.name}>
                          <span className="block truncate">{a.name}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ilu-notes">{t('illustrations.fieldNotes')}</Label>
              <Textarea
                id="ilu-notes"
                rows={3}
                value={promptNotes}
                onChange={(e) => setPromptNotes(e.target.value)}
                placeholder={t('illustrations.fieldNotesPh')}
              />
            </div>
          </TabsContent>
        </Tabs>
      </form>
    </AppDialog>
  )
}
