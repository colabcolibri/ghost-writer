import { useState } from 'react'
import { BookOpen, Feather, Layers } from 'lucide-react'
import {
  AppDialog,
  Button,
  Input,
  Label,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components'
import { useI18n } from '@/i18n'
import { collectionRepository, type CollectionSummary } from '@/lib/collection-repository'
import { EditorialFields } from '../overview/EditorialFields'
import { SharedCatalog } from './SharedCatalog'

type Props = { collection: CollectionSummary; close: () => void; refresh: () => void }
export default function CollectionSettingsDialog({ collection, close, refresh }: Props) {
  const { t, locale } = useI18n()
  const en = locale === 'en'
  const fiction = collection.bookKind !== 'nonfiction'
  const [title, setTitle] = useState(collection.title)
  const [subtitle, setSubtitle] = useState(collection.subtitle ?? '')
  const [description, describe] = useState(collection.description ?? '')
  const [context, change] = useState(collection.agentContext ?? {})
  const [saving, setSaving] = useState(false)
  const [error, warn] = useState('')
  const [tab, setTab] = useState('general')
  async function save() {
    if (!title.trim() || saving) return
    setSaving(true)
    try {
      await collectionRepository.updateCollection(collection.id, {
        title,
        subtitle,
        description,
        agentContext: context,
        expectedRevision: collection.updatedAt,
      })
      refresh()
      close()
    } catch (e) {
      warn(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }
  return (
    <AppDialog
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
      title={collection.title}
      maxWidthClass="sm:max-w-3xl"
      description={
        en
          ? 'Collection settings for current and future volumes.'
          : 'Configurações da coleção para os volumes atuais e futuros.'
      }
      footer={
        <>
          <Button variant="outline" onClick={close}>
            {t('common.close')}
          </Button>
          <Button disabled={saving || !title.trim()} onClick={save}>
            {saving ? t('collections.savingCollection') : t('common.saveChanges')}
          </Button>
        </>
      }
    >
      <Tabs value={tab} onValueChange={(v) => setTab(String(v))} className="space-y-3">
        <TabsList className="w-full">
          <TabsTrigger value="general">
            <BookOpen />
            {en ? 'General' : 'Geral'}
          </TabsTrigger>
          <TabsTrigger value="guidance">
            <Feather />
            {en ? 'Guidelines' : 'Diretrizes'}
          </TabsTrigger>
          <TabsTrigger value="catalog">
            <Layers />
            {fiction ? (en ? 'Cast' : 'Elenco') : en ? 'Concepts' : 'Conceitos'}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="general" className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="edit-col-title">{t('collections.collectionTitleLabel')}</Label>
            <Input
              id="edit-col-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-col-subtitle">{t('collections.collectionSubtitleLabel')}</Label>
            <Input
              id="edit-col-subtitle"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-col-desc">{t('collections.collectionDescLabel')}</Label>
            <Textarea
              id="edit-col-desc"
              value={description}
              onChange={(e) => describe(e.target.value)}
            />
          </div>
          <p className="text-sm text-muted-foreground">
            {en
              ? 'Under Knowledge, share materials, research and references. In each volume, use Threads to manage continuity across the collection.'
              : 'Em Conhecimento, compartilhe materiais, pesquisas e fontes. Em cada volume, gerencie os fios e fatos da coleção na área de coerência.'}
          </p>
        </TabsContent>
        <TabsContent value="guidance" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {en
              ? 'The coauthor uses these defaults wherever a book leaves a field blank. Each volume can override individual fields.'
              : 'O coautor usa estas diretrizes nos campos deixados em branco em cada livro. O que você preencher no volume terá prioridade.'}
          </p>
          <EditorialFields value={context} change={change} kind={collection.bookKind} />
        </TabsContent>
        <TabsContent value="catalog">
          <SharedCatalog collection={collection} refresh={refresh} />
        </TabsContent>
      </Tabs>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </AppDialog>
  )
}
