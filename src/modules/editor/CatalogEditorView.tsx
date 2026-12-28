import { BookMarked, Sparkles } from 'lucide-react'
import { Card, CardContent, CardHeader, Input, Label, Textarea } from '@/components'
import { useI18n } from '@/i18n'
import { CatalogCardBox, resolveCatalogFields } from '@/modules/editorial/CatalogPageRenderer'
import type { BookCatalogData, BookMeta } from '@/types/book'

interface CatalogEditorViewProps {
  bookMeta: BookMeta
  onUpdateCatalog: (next: BookCatalogData) => Promise<void>
}

export function CatalogEditorView({ bookMeta, onUpdateCatalog }: CatalogEditorViewProps) {
  const { t: labelText } = useI18n()
  const { locale } = useI18n()
  const isEn = locale === 'en'
  const data = bookMeta.catalogData || {}
  const resolved = resolveCatalogFields(bookMeta)

  function patch(partial: Partial<BookCatalogData>) {
    void onUpdateCatalog({
      ...data,
      ...partial,
    })
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-6 px-6 py-8 lg:grid-cols-[1.15fr_0.85fr]">
      {/* Structured CIP Form */}
      <div className="space-y-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookMarked className="text-primary size-4" />
            <h2 className="font-serif text-lg font-semibold">
              {isEn ? 'Cataloging-in-Publication (CIP)' : 'Ficha Catalográfica (CIP)'}
            </h2>
          </div>
          <p className="text-muted-foreground text-xs">
            {isEn
              ? 'Fill in the bibliographic metadata. Empty fields automatically inherit from the book settings.'
              : 'Preencha os dados bibliográficos no padrão ficha. Campos vazios herdam automaticamente do livro.'}
          </p>
        </div>

        <Card className="editorial-sheet">
          <CardHeader className="pb-2">
            <h3 className="text-xs font-semibold tracking-wide uppercase text-muted-foreground">
              {isEn ? 'Author & Title' : 'Autoria & Identificação'}
            </h3>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs">
                {isEn ? 'Author (Last, First)' : 'Autor (Sobrenome, Nome)'}
              </Label>
              <Input
                value={data.authorInverted ?? ''}
                onChange={(e) => patch({ authorInverted: e.target.value })}
                placeholder={resolved.authorInverted}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Cutter</Label>
              <Input
                value={data.cutter ?? ''}
                onChange={(e) => patch({ cutter: e.target.value })}
                placeholder={labelText('labels.catalogAuthorCode')}
                className="font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{isEn ? 'Title' : 'Título'}</Label>
              <Input
                value={data.title ?? ''}
                onChange={(e) => patch({ title: e.target.value })}
                placeholder={bookMeta.title}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{isEn ? 'Subtitle' : 'Subtítulo'}</Label>
              <Input
                value={data.subtitle ?? ''}
                onChange={(e) => patch({ subtitle: e.target.value })}
                placeholder={bookMeta.subtitle || '—'}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs">
                {isEn ? 'Contributors (translator, illustrator, editor)' : 'Colaboradores (revisão, tradução, ilustração)'}
              </Label>
              <Input
                value={data.contributors ?? ''}
                onChange={(e) => patch({ contributors: e.target.value })}
                placeholder={labelText('labels.catalogCredits')}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="editorial-sheet">
          <CardHeader className="pb-2">
            <h3 className="text-xs font-semibold tracking-wide uppercase text-muted-foreground">
              {isEn ? 'Publication & Classification' : 'Publicação, ISBN & Classificação'}
            </h3>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label className="text-xs">{isEn ? 'Edition' : 'Edição'}</Label>
              <Input
                value={data.edition ?? ''}
                onChange={(e) => patch({ edition: e.target.value })}
                placeholder={resolved.edition}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{isEn ? 'City' : 'Cidade'}</Label>
              <Input
                value={data.city ?? ''}
                onChange={(e) => patch({ city: e.target.value })}
                placeholder={resolved.city}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{isEn ? 'Year' : 'Ano'}</Label>
              <Input
                value={data.year ?? ''}
                onChange={(e) => patch({ year: e.target.value })}
                placeholder={resolved.year}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs">{isEn ? 'Publisher' : 'Editora / Selo'}</Label>
              <Input
                value={data.publisher ?? ''}
                onChange={(e) => patch({ publisher: e.target.value })}
                placeholder={resolved.publisher}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{isEn ? 'Physical desc.' : 'Descrição física'}</Label>
              <Input
                value={data.physicalDesc ?? ''}
                onChange={(e) => patch({ physicalDesc: e.target.value })}
                placeholder={labelText('labels.catalogDimensions')}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">ISBN</Label>
              <Input
                value={data.isbn ?? ''}
                onChange={(e) => patch({ isbn: e.target.value })}
                placeholder="978-65-00-00000-0"
                className="font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">CDD</Label>
              <Input
                value={data.cdd ?? ''}
                onChange={(e) => patch({ cdd: e.target.value })}
                placeholder={labelText('labels.catalogClassification')}
                className="font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">CDU</Label>
              <Input
                value={data.cdu ?? ''}
                onChange={(e) => patch({ cdu: e.target.value })}
                placeholder={labelText('labels.optional')}
                className="font-mono"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-3">
              <Label className="text-xs">
                {isEn ? 'Subjects & Tracings' : 'Assuntos / Entradas secundárias'}
              </Label>
              <Textarea
                rows={2}
                value={data.subjects ?? ''}
                onChange={(e) => patch({ subjects: e.target.value })}
                placeholder={labelText('labels.catalogSubjects')}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-3">
              <Label className="text-xs">
                {isEn ? 'Librarian (CRB)' : 'Bibliotecário responsável (CRB)'}
              </Label>
              <Input
                value={data.librarian ?? ''}
                onChange={(e) => patch({ librarian: e.target.value })}
                placeholder={labelText('labels.catalogLibrarian')}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="editorial-sheet">
          <CardHeader className="pb-2">
            <h3 className="text-xs font-semibold tracking-wide uppercase text-muted-foreground">
              {isEn ? 'Copyright & Credits (top of page)' : 'Copyright & Créditos (topo da página)'}
            </h3>
          </CardHeader>
          <CardContent>
            <Textarea
              rows={3}
              value={data.copyrightNote ?? ''}
              onChange={(e) => patch({ copyrightNote: e.target.value })}
              placeholder={resolved.copyrightNote}
            />
          </CardContent>
        </Card>
      </div>

      {/* Live CIP Card Preview */}
      <div className="lg:sticky lg:top-6 space-y-3 self-start">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Sparkles className="size-3.5" />
          <span>{isEn ? 'Live CIP Card Preview' : 'Prévia ao vivo da Ficha'}</span>
        </div>
        <div className="bg-paper dark:!bg-paper text-paper-foreground rounded-xl border p-6 shadow-sm space-y-5">
          <div className="text-paper-foreground/75 text-xs leading-relaxed whitespace-pre-line">
            {resolved.copyrightNote}
          </div>
          <div className="space-y-2 border-t pt-4">
            <p className="text-paper-foreground/80 text-center font-sans text-xs font-semibold tracking-wider uppercase">
              {isEn
                ? 'Cataloging-in-Publication (CIP)'
                : 'Dados Internacionais de Catalogação na Publicação (CIP)'}
            </p>
            <CatalogCardBox fields={resolved} compact />
            {resolved.librarian && (
              <p className="text-paper-foreground/75 text-center font-sans text-xs">
                {resolved.librarian}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
