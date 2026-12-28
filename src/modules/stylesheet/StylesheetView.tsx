import { useI18n } from '@/i18n'
import { useState } from 'react'
import { BookOpen, Feather, Image, Palette, Plus, Sparkles, Trash2 } from 'lucide-react'
import {
  AppButton,
  AppCard,
  AppConfirmDialog,
  AppDialog,
  AppEmptyState,
  AppFilterBar,
  AppImageLightbox,
  AppPageHeader,
  AppPanelSection,
  AppSectionHeader,
  AppStatCard,
  AppThemeToggle,
  Badge,
  Button,
  Input,
  Label,
  Progress,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components'
import type { ThemeMode } from '@/hooks/use-theme'

interface StylesheetViewProps {
  theme: ThemeMode
  onToggleTheme: () => void
  onBack: () => void
}

const COLOR_TOKENS = [
  { name: 'background', varClass: 'bg-background', label: 'Fundo Principal' },
  { name: 'surface', varClass: 'bg-surface', label: 'Barras Laterais' },
  { name: 'card', varClass: 'bg-card', label: 'Cartões' },
  { name: 'paper', varClass: 'bg-paper', label: 'Folha Editorial' },
  { name: 'primary', varClass: 'bg-primary', label: 'Primária' },
  { name: 'secondary', varClass: 'bg-secondary', label: 'Secundária' },
  { name: 'accent', varClass: 'bg-accent', label: 'Destaque / Hover' },
  { name: 'destructive', varClass: 'bg-destructive', label: 'Destrutiva' },
]

export function StylesheetView({ theme, onToggleTheme, onBack }: StylesheetViewProps) {
  const { t: labelText } = useI18n()
  const [sampleDialogOpen, setSampleDialogOpen] = useState(false)
  const [sampleConfirmOpen, setSampleConfirmOpen] = useState(false)
  const [sampleLightboxOpen, setSampleLightboxOpen] = useState(false)
  const [filterValue, setFilterValue] = useState<'all' | 'draft' | 'done'>('all')
  const [filterSearch, setFilterSearch] = useState('')
  const [selectValue, setSelectValue] = useState('rascunho')

  return (
    <div className="writer-guide bg-background flex h-dvh flex-col overflow-hidden">
      <AppPageHeader
        title={labelText('labels.stylesheetDesignSystem')}
        subtitle={labelText('labels.tokensCompositeTemplatesAndEditorial')}
        leading={<Palette className="text-primary size-4 shrink-0" />}
        onBack={onBack}
        actions={
          <>
            <Badge variant="outline">{labelText('labels.mode')} {theme === 'dark' ? 'Escuro' : 'Claro'}</Badge>
            <AppThemeToggle theme={theme} onToggle={onToggleTheme} />
          </>
        }
      />

      <ScrollArea className="min-h-0 flex-1">
        <main className="mx-auto max-w-6xl space-y-10 px-6 py-10">
          {/* 1. Identidade Visual */}
          <section className="space-y-4">
            <AppSectionHeader
              title={labelText('labels.example1VisualIdentityTokens')}
              subtitle={labelText('labels.warmEditorialPaletteWithLight')}
            />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {COLOR_TOKENS.map((token) => (
                <div
                  key={token.name}
                  className="bg-card flex items-center gap-3 rounded-lg border p-3"
                >
                  <div className={`size-10 shrink-0 rounded-md border ${token.varClass}`} />
                  <div>
                    <p className="text-sm font-medium">{token.label}</p>
                    <p className="text-muted-foreground text-xs font-mono">--{token.name}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <AppCard title={labelText('labels.uiTypographyInter')} description={labelText('labels.interfaceButtonsNavigationAndMetrics')}>
                <div className="space-y-2">
                  <p className="text-2xl font-semibold tracking-tight">{labelText('labels.interfaceHeading')}</p>
                  <p className="text-muted-foreground text-sm">
                    {labelText('labels.readableSupportingTextForMaps')}
                  </p>
                </div>
              </AppCard>

              <AppCard title={labelText('labels.editorialTypographyNewsreader')} description={labelText('labels.chapterWritingAndPageLayout')}>
                <div className="space-y-2 font-serif">
                  <p className="text-2xl font-semibold">{labelText('labels.theInvisibleWeb')}</p>
                  <p className="text-base leading-relaxed">
                    {labelText('labels.genuineListeningBeginsWhenThe')}
                  </p>
                </div>
              </AppCard>
            </div>

            <AppCard
              title={labelText('labels.typeScaleTailwindTheme')}
              description={labelText('labels.theInterfaceUsesA16px')}
            >
              <div className="divide-y">
                {[
                  { token: 'text-xs', varName: '--text-xs', px: '13px (0.8125rem)', role: 'Mínimo — legendas, badges, eyebrows e metadados', sampleClass: 'text-xs' },
                  { token: 'text-sm', varName: '--text-sm', px: '14px (0.875rem)', role: 'Menus, botões, listas e textos auxiliares', sampleClass: 'text-sm' },
                  { token: 'text-base', varName: '--text-base', px: '16px (1rem)', role: 'Padrão — parágrafos, descrições e leitura confortável', sampleClass: 'text-base' },
                  { token: 'text-lg', varName: '--text-lg', px: '18px (1.125rem)', role: 'Subtítulos e destaques de abertura', sampleClass: 'text-lg' },
                  { token: 'text-xl', varName: '--text-xl', px: '20px (1.25rem)', role: 'Títulos de cards e seções secundárias', sampleClass: 'text-xl' },
                  { token: 'text-2xl', varName: '--text-2xl', px: '24px (1.5rem)', role: 'Títulos de página e capítulos', sampleClass: 'text-2xl' },
                ].map((row) => (
                  <div
                    key={row.token}
                    className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                  >
                    <div className="flex items-baseline gap-3">
                      <code className="text-primary w-20 shrink-0 font-mono text-xs font-semibold">
                        {row.token}
                      </code>
                      <span className={row.sampleClass}>{row.role}</span>
                    </div>
                    <span className="text-muted-foreground shrink-0 font-mono text-xs">
                      {row.varName} · {row.px}
                    </span>
                  </div>
                ))}
              </div>
            </AppCard>
          </section>

          <Separator />

          {/* 2. Primitivos Base (ui/) */}
          <section className="space-y-4">
            <AppSectionHeader
              title={labelText('labels.example2BasePrimitivesSrcComponents')}
              subtitle={labelText('labels.shadcnComponentsKeepApplicationLogic')}
            />

            <div className="grid gap-6 md:grid-cols-2">
              <AppCard title={labelText('labels.buttonsBadges')}>
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <Button>{labelText('labels.default')}</Button>
                    <Button variant="secondary">{labelText('labels.secondary')}</Button>
                    <Button variant="outline">{labelText('labels.outline')}</Button>
                    <Button variant="ghost">Ghost</Button>
                    <Button variant="destructive">{labelText('labels.destructive')}</Button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge>{labelText('labels.ready')}</Badge>
                    <Badge variant="secondary">{labelText('labels.inReview')}</Badge>
                    <Badge variant="outline">{labelText('labels.draft')}</Badge>
                    <Badge variant="destructive">{labelText('labels.warning')}</Badge>
                  </div>
                </div>
              </AppCard>

              <AppCard title={labelText('labels.inputsSelectProgress')}>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>{labelText('labels.title')}</Label>
                      <Input defaultValue="A Arte da Escuta" />
                    </div>
                    <div className="space-y-1">
                      <Label>{labelText('labels.status')}</Label>
                      <Select value={selectValue} onValueChange={(v) => v !== null && setSelectValue(v)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ideia">{labelText('labels.idea')}</SelectItem>
                          <SelectItem value="rascunho">{labelText('labels.draft')}</SelectItem>
                          <SelectItem value="revisao">{labelText('labels.inReview')}</SelectItem>
                          <SelectItem value="pronto">{labelText('labels.ready')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>{labelText('labels.goalProgress64')}</Label>
                    <Progress value={64} />
                  </div>
                </div>
              </AppCard>

              <AppCard title={labelText('labels.tabs')}>
                <Tabs defaultValue="escrita">
                  <TabsList>
                    <TabsTrigger value="escrita">{labelText('labels.write')}</TabsTrigger>
                    <TabsTrigger value="mapeado">{labelText('labels.mapped')}</TabsTrigger>
                    <TabsTrigger value="pagina">{labelText('labels.page')}</TabsTrigger>
                  </TabsList>
                  <TabsContent value="escrita" className="text-muted-foreground text-xs">
                    {labelText('labels.writeTabContent')}
                  </TabsContent>
                  <TabsContent value="mapeado" className="text-muted-foreground text-xs">
                    {labelText('labels.mappedTabContent')}
                  </TabsContent>
                  <TabsContent value="pagina" className="text-muted-foreground text-xs">
                    {labelText('labels.pagePreviewTabContent')}
                  </TabsContent>
                </Tabs>
              </AppCard>

              <AppCard title={labelText('labels.scrollareaShadcn')}>
                <ScrollArea className="h-32 rounded-md border p-3">
                  <div className="space-y-2 text-xs">
                    {Array.from({ length: 12 }).map((_, idx) => (
                      <p key={idx} className="text-muted-foreground">
                        {labelText('labels.row')} {idx + 1} {labelText('labels.customScrollingWithTheShadcn')}
                      </p>
                    ))}
                  </div>
                </ScrollArea>
              </AppCard>
            </div>
          </section>

          <Separator />

          {/* 3. Templates Compostos (App*) */}
          <section className="space-y-4">
            <AppSectionHeader
              title={labelText('labels.example3CompositeTemplatesSrcComponents')}
              subtitle={labelText('labels.reusableStudioComponentsBuiltOn')}
              action={
                <AppButton
                  leftIcon={<Sparkles className="size-4" />}
                  onClick={() => setSampleDialogOpen(true)}
                >
                  {labelText('labels.openAppdialog')}
                </AppButton>
              }
            />

            <div className="grid gap-4 sm:grid-cols-3">
              <AppStatCard
                label={labelText('labels.appstatcard')}
                value="45.000"
                hint="Meta de palavras"
                icon={<Feather className="size-4" />}
              />
              <AppCard
                title={labelText('labels.appcardWithSpine')}
                description={labelText('labels.basedOnCardWithAccentcolor')}
                accentColor="#2563eb"
              >
                <p className="text-muted-foreground text-xs">
                  {labelText('labels.forBooksAndRecordsWith')}
                </p>
              </AppCard>
              <AppCard title={labelText('labels.appbuttonStates')}>
                <div className="flex flex-wrap gap-2">
                  <AppButton leftIcon={<Plus className="size-4" />}>{labelText('labels.withIcon')}</AppButton>
                  <AppButton loading>{labelText('labels.saving')}</AppButton>
                </div>
              </AppCard>
            </div>

            <AppEmptyState
              icon={<BookOpen className="size-5" />}
              title={labelText('labels.appemptystate')}
              description={labelText('labels.sharedEmptyStateForBooks')}
              action={
                <AppButton variant="outline" size="sm">
                  {labelText('labels.sampleAction')}
                </AppButton>
              }
            />

            <AppPanelSection
              title={labelText('labels.apppanelsectionAppfilterbar')}
              description={labelText('labels.searchAndFiltersUsedBy')}
              badge={<Badge variant="secondary">{labelText('labels.dry')}</Badge>}
              actions={
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => setSampleLightboxOpen(true)}>
                    <Image className="size-3.5" />
                    {labelText('labels.appimagelightbox')}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setSampleConfirmOpen(true)}>
                    <Trash2 className="size-3.5" />
                    {labelText('labels.appconfirmdialog')}
                  </Button>
                </div>
              }
            >
              <AppFilterBar
                value={filterValue}
                onChange={setFilterValue}
                searchValue={filterSearch}
                onSearchChange={setFilterSearch}
                searchPlaceholder="Filtrar cenas ou referências..."
                options={[
                  { value: 'all', label: 'Todos', count: 13 },
                  { value: 'draft', label: 'Planejados', count: 8 },
                  { value: 'done', label: 'Gerados', count: 5 },
                ]}
              />
            </AppPanelSection>
          </section>

          <Separator />

          {/* 4. Referência Editorial & Markdown */}
          <section className="space-y-4">
            <AppSectionHeader
              title={labelText('labels.example4EditorialReferenceWebReader')}
              subtitle={labelText('labels.syntaxSupportedByTheShared')}
            />

            <div className="grid gap-4 lg:grid-cols-2">
              <AppPanelSection
                title={labelText('labels.blocksAlignment')}
                description={labelText('labels.usePrefixesAtTheBeginning')}
              >
                <div className="space-y-2 font-mono text-xs">
                  <div className="bg-muted/50 rounded border p-2">
                    <code>{labelText('labels.italicQuoteOrEpigraphWith')}</code>
                  </div>
                  <div className="bg-muted/50 rounded border p-2">
                    <code>{labelText('labels.centerCenteredTextWithoutIndentation')}</code>
                  </div>
                  <div className="bg-muted/50 rounded border p-2">
                    <code>{labelText('labels.rightRightAlignedSignatureOr')}</code>
                  </div>
                  <div className="bg-muted/50 rounded border p-2">
                    <code>{labelText('labels.leftLeftAlignedParagraph')}</code>
                  </div>
                  <div className="bg-muted/50 rounded border p-2">
                    <code>{labelText('labels.listItem')}</code>
                  </div>
                </div>
              </AppPanelSection>

              <AppPanelSection
                title={labelText('labels.imagePositioningAndSizing')}
                description={labelText('labels.fivePositionsAndThreeSizes')}
              >
                <div className="space-y-2 font-mono text-xs">
                  <div className="bg-muted/50 rounded border p-2">
                    <code>{labelText('labels.centerImage')}</code>
                    <p className="text-muted-foreground mt-0.5 font-sans">{labelText('labels.centeredDefault')}</p>
                  </div>
                  <div className="bg-muted/50 rounded border p-2">
                    <code>{labelText('labels.leftImage')}</code>
                    <p className="text-muted-foreground mt-0.5 font-sans">
                      {labelText('labels.leftOfTheFollowingParagraph')}
                    </p>
                  </div>
                  <div className="bg-muted/50 rounded border p-2">
                    <code>{labelText('labels.rightImage')}</code>
                    <p className="text-muted-foreground mt-0.5 font-sans">
                      {labelText('labels.rightOfTheFollowingParagraph')}
                    </p>
                  </div>
                  <div className="bg-muted/50 rounded border p-2">
                    <code>{labelText('labels.openingImage')}</code>
                    <p className="text-muted-foreground mt-0.5 font-sans">
                      {labelText('labels.openingOrFullPage')}
                    </p>
                  </div>
                </div>
              </AppPanelSection>
            </div>
          </section>
        </main>
      </ScrollArea>

      <AppDialog
        open={sampleDialogOpen}
        onOpenChange={setSampleDialogOpen}
        title={labelText('labels.appdialogExample')}
        description={labelText('labels.compositeModalBuiltOnThe')}
        footer={
          <Button onClick={() => setSampleDialogOpen(false)}>{labelText('labels.close')}</Button>
        }
      >
        <div className="space-y-2">
          <Label>{labelText('labels.note')}</Label>
          <Textarea placeholder={labelText('labels.writeANote')} />
        </div>
      </AppDialog>

      <AppImageLightbox
        open={sampleLightboxOpen}
        onClose={() => setSampleLightboxOpen(false)}
        title={labelText('labels.appimagelightboxExample')}
        description={labelText('labels.sharedDialogForInspectingHigh')}
        imageUrl="gw-logo.jpg"
        alt={labelText('labels.ghostWriterLogo')}
      />

      <AppConfirmDialog
        open={sampleConfirmOpen}
        onOpenChange={setSampleConfirmOpen}
        title={labelText('labels.confirmDestructiveAction')}
        description={labelText('labels.reusableAppconfirmdialogForDeletion')}
        confirmLabel="Confirmar"
        onConfirm={() => setSampleConfirmOpen(false)}
      />
    </div>
  )
}
