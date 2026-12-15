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
  const [sampleDialogOpen, setSampleDialogOpen] = useState(false)
  const [sampleConfirmOpen, setSampleConfirmOpen] = useState(false)
  const [sampleLightboxOpen, setSampleLightboxOpen] = useState(false)
  const [filterValue, setFilterValue] = useState<'all' | 'draft' | 'done'>('all')
  const [filterSearch, setFilterSearch] = useState('')
  const [selectValue, setSelectValue] = useState('rascunho')

  return (
    <div className="writer-guide bg-background flex h-dvh flex-col overflow-hidden">
      <AppPageHeader
        title="Stylesheet & Design System"
        subtitle="Tokens, templates compostos e padrões editoriais"
        leading={<Palette className="text-primary size-4 shrink-0" />}
        onBack={onBack}
        actions={
          <>
            <Badge variant="outline">Modo: {theme === 'dark' ? 'Escuro' : 'Claro'}</Badge>
            <AppThemeToggle theme={theme} onToggle={onToggleTheme} />
          </>
        }
      />

      <ScrollArea className="min-h-0 flex-1">
        <main className="mx-auto max-w-6xl space-y-10 px-6 py-10">
          {/* 1. Identidade Visual */}
          <section className="space-y-4">
            <AppSectionHeader
              title="1. Identidade Visual & Tokens"
              subtitle="Paleta editorial quente com suporte completo a Light e Dark mode."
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
              <AppCard title="Tipografia UI (Inter)" description="Interface, botões, navegação e métricas">
                <div className="space-y-2">
                  <p className="text-2xl font-semibold tracking-tight">Título da Interface</p>
                  <p className="text-muted-foreground text-sm">
                    Texto auxiliar legível para mapas, listas de capítulos e inspetor lateral.
                  </p>
                </div>
              </AppCard>

              <AppCard title="Tipografia Editorial (Newsreader)" description="Escrita de capítulos e página diagramada">
                <div className="space-y-2 font-serif">
                  <p className="text-2xl font-semibold">A Teia Invisível</p>
                  <p className="text-base leading-relaxed">
                    “A escuta genuína começa quando o ruído interno silencia o suficiente para ouvirmos o não-dito.”
                  </p>
                </div>
              </AppCard>
            </div>

            <AppCard
              title="Escala de Tamanhos de Fonte (Tailwind @theme)"
              description="Padrão global em src/index.css: base 16px, mínimo absoluto xs 13px (proibido usar tamanhos menores que 13px)."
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
              title="2. Primitivos Base (src/components/ui)"
              subtitle="Componentes shadcn puros, nunca modificados diretamente para regra de negócio."
            />

            <div className="grid gap-6 md:grid-cols-2">
              <AppCard title="Buttons & Badges">
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <Button>Default</Button>
                    <Button variant="secondary">Secondary</Button>
                    <Button variant="outline">Outline</Button>
                    <Button variant="ghost">Ghost</Button>
                    <Button variant="destructive">Destructive</Button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge>Pronto</Badge>
                    <Badge variant="secondary">Em revisão</Badge>
                    <Badge variant="outline">Rascunho</Badge>
                    <Badge variant="destructive">Alerta</Badge>
                  </div>
                </div>
              </AppCard>

              <AppCard title="Inputs, Select & Progress">
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Título</Label>
                      <Input defaultValue="A Arte da Escuta" />
                    </div>
                    <div className="space-y-1">
                      <Label>Status</Label>
                      <Select value={selectValue} onValueChange={(v) => v !== null && setSelectValue(v)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ideia">Ideia</SelectItem>
                          <SelectItem value="rascunho">Rascunho</SelectItem>
                          <SelectItem value="revisao">Em revisão</SelectItem>
                          <SelectItem value="pronto">Pronto</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Progresso da meta (64%)</Label>
                    <Progress value={64} />
                  </div>
                </div>
              </AppCard>

              <AppCard title="Tabs">
                <Tabs defaultValue="escrita">
                  <TabsList>
                    <TabsTrigger value="escrita">Escrita</TabsTrigger>
                    <TabsTrigger value="mapeado">Mapeado</TabsTrigger>
                    <TabsTrigger value="pagina">Página</TabsTrigger>
                  </TabsList>
                  <TabsContent value="escrita" className="text-muted-foreground text-xs">
                    Conteúdo da aba Escrita.
                  </TabsContent>
                  <TabsContent value="mapeado" className="text-muted-foreground text-xs">
                    Conteúdo da aba Mapeado.
                  </TabsContent>
                  <TabsContent value="pagina" className="text-muted-foreground text-xs">
                    Conteúdo da aba Página Editorial.
                  </TabsContent>
                </Tabs>
              </AppCard>

              <AppCard title="ScrollArea (shadcn)">
                <ScrollArea className="h-32 rounded-md border p-3">
                  <div className="space-y-2 text-xs">
                    {Array.from({ length: 12 }).map((_, idx) => (
                      <p key={idx} className="text-muted-foreground">
                        Linha {idx + 1} — Exemplo de rolagem customizada com o ScrollArea do shadcn.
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
              title="3. Templates Compostos (src/components/templates)"
              subtitle="Componentes derivados sobre o base /ui para compor o estúdio de livros."
              action={
                <AppButton
                  leftIcon={<Sparkles className="size-4" />}
                  onClick={() => setSampleDialogOpen(true)}
                >
                  Abrir AppDialog
                </AppButton>
              }
            />

            <div className="grid gap-4 sm:grid-cols-3">
              <AppStatCard
                label="AppStatCard"
                value="45.000"
                hint="Meta de palavras"
                icon={<Feather className="size-4" />}
              />
              <AppCard
                title="AppCard com Lombada"
                description="Derivado de Card com accentColor"
                accentColor="#2563eb"
              >
                <p className="text-muted-foreground text-xs">
                  Usado nos livros e fichas com destaque visual lateral.
                </p>
              </AppCard>
              <AppCard title="AppButton States">
                <div className="flex flex-wrap gap-2">
                  <AppButton leftIcon={<Plus className="size-4" />}>Com ícone</AppButton>
                  <AppButton loading>Salvando</AppButton>
                </div>
              </AppCard>
            </div>

            <AppEmptyState
              icon={<BookOpen className="size-5" />}
              title="AppEmptyState"
              description="Estado vazio padronizado para listas de livros, capítulos ou marcações."
              action={
                <AppButton variant="outline" size="sm">
                  Ação de exemplo
                </AppButton>
              }
            />

            <AppPanelSection
              title="AppPanelSection & AppFilterBar"
              description="Barra única de busca + filtros em pill reutilizada em Ilustrações, Acervo e Inspetor."
              badge={<Badge variant="secondary">DRY</Badge>}
              actions={
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => setSampleLightboxOpen(true)}>
                    <Image className="size-3.5" />
                    AppImageLightbox
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setSampleConfirmOpen(true)}>
                    <Trash2 className="size-3.5" />
                    AppConfirmDialog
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
              title="4. Referência Editorial (Leitor Web + PDF A5)"
              subtitle="Sintaxe finita suportada pelo parser único em src/lib/markdown-utils.tsx."
            />

            <div className="grid gap-4 lg:grid-cols-2">
              <AppPanelSection
                title="Blocos & Alinhamentos"
                description="Use prefixos simples no início do parágrafo."
              >
                <div className="space-y-2 font-mono text-xs">
                  <div className="bg-muted/50 rounded border p-2">
                    <code>&gt; Citação ou epígrafe em itálico com barra lateral</code>
                  </div>
                  <div className="bg-muted/50 rounded border p-2">
                    <code>[center] Texto centralizado (sem recuo)</code>
                  </div>
                  <div className="bg-muted/50 rounded border p-2">
                    <code>[right] Assinatura ou data à direita</code>
                  </div>
                  <div className="bg-muted/50 rounded border p-2">
                    <code>[left] Parágrafo alinhado à esquerda</code>
                  </div>
                  <div className="bg-muted/50 rounded border p-2">
                    <code>- Item de lista simples</code>
                  </div>
                </div>
              </AppPanelSection>

              <AppPanelSection
                title="Posicionamento e Tamanhos de Imagem"
                description="5 posições × 3 tamanhos (pequena, media, grande)."
              >
                <div className="space-y-2 font-mono text-xs">
                  <div className="bg-muted/50 rounded border p-2">
                    <code>![Legenda](assets/cena.webp)</code>
                    <p className="text-muted-foreground mt-0.5 font-sans">Centralizada (padrão)</p>
                  </div>
                  <div className="bg-muted/50 rounded border p-2">
                    <code>![Legenda|esquerda,pequena](assets/nilo.webp)</code>
                    <p className="text-muted-foreground mt-0.5 font-sans">
                      Ao lado esquerdo do parágrafo seguinte
                    </p>
                  </div>
                  <div className="bg-muted/50 rounded border p-2">
                    <code>![Legenda|direita,media](assets/eco.webp)</code>
                    <p className="text-muted-foreground mt-0.5 font-sans">
                      Ao lado direito do parágrafo seguinte
                    </p>
                  </div>
                  <div className="bg-muted/50 rounded border p-2">
                    <code>![Legenda|abertura](assets/capa.webp)</code>
                    <p className="text-muted-foreground mt-0.5 font-sans">
                      Destaque de abertura ou pagina-inteira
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
        title="Exemplo de AppDialog"
        description="Modal composto sobre o Dialog do shadcn."
        footer={
          <Button onClick={() => setSampleDialogOpen(false)}>Fechar</Button>
        }
      >
        <div className="space-y-2">
          <Label>Anotação</Label>
          <Textarea placeholder="Escreva uma nota..." />
        </div>
      </AppDialog>

      <AppImageLightbox
        open={sampleLightboxOpen}
        onClose={() => setSampleLightboxOpen(false)}
        title="Exemplo de AppImageLightbox"
        description="Modal único para inspecionar ilustrações e referências em alta resolução."
        imageUrl="gw-logo.jpg"
        alt="Ghost Writer Logo"
      />

      <AppConfirmDialog
        open={sampleConfirmOpen}
        onOpenChange={setSampleConfirmOpen}
        title="Confirmar ação destrutiva?"
        description="Exemplo de AppConfirmDialog reutilizável para exclusões."
        confirmLabel="Confirmar"
        onConfirm={() => setSampleConfirmOpen(false)}
      />
    </div>
  )
}
