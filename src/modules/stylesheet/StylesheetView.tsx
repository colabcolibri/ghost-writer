import { useState } from 'react'
import { ArrowLeft, BookOpen, Feather, Palette, Plus, Sparkles } from 'lucide-react'
import {
  AppButton,
  AppCard,
  AppDialog,
  AppEmptyState,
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
  const [selectValue, setSelectValue] = useState('rascunho')

  return (
    <div className="bg-background flex h-screen flex-col overflow-hidden">
      <header className="bg-card/95 shrink-0 border-b backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={onBack}>
              <ArrowLeft className="size-4" />
              Voltar
            </Button>
            <Separator orientation="vertical" className="h-5" />
            <div className="flex items-center gap-2">
              <Palette className="text-primary size-4" />
              <h1 className="text-base font-semibold tracking-tight">
                Stylesheet & Design System
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant="outline">Modo: {theme === 'dark' ? 'Escuro' : 'Claro'}</Badge>
            <AppThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
        </div>
      </header>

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
                      <Select value={selectValue} onValueChange={setSelectValue}>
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
    </div>
  )
}
