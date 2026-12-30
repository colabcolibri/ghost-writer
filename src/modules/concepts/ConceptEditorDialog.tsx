import { useEffect, useState } from 'react'
import {
  AppDialog,
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@/components'
import { useI18n } from '@/i18n'
import { formatProfileTextField, resolveEntityKind } from '@/lib/book-kind-modules'
import {
  resolveNonfictionTaxonomy,
  type NonfictionTaxonomyConfig,
} from '@/lib/nonfiction-taxonomy'
import type { BookChapter, CharacterProfile, EntityKind } from '@/types/book'

const CONCEPT_COLORS = [
  '#7c3aed',
  '#059669',
  '#2563eb',
  '#d97706',
  '#dc2626',
  '#0891b2',
  '#9333ea',
  '#4f46e5',
]

interface ConceptEditorDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  concept: CharacterProfile | null
  chapters: BookChapter[]
  bookId?:string
  taxonomy?: NonfictionTaxonomyConfig
  defaultColorIndex?: number
  onSave: (concept: CharacterProfile) => Promise<void>
}

export function ConceptEditorDialog({
  open,
  onOpenChange,
  concept,
  chapters,
  taxonomy,bookId,
  defaultColorIndex = 0,
  onSave,
}: ConceptEditorDialogProps) {
  const { locale } = useI18n()
  const [error,setError]=useState('')
  useEffect(()=>{if(open)setError('')},[open])
  const isEn = locale === 'en'
  const activeTaxonomy = resolveNonfictionTaxonomy(taxonomy, concept ? [concept] : undefined)
  const defaultKind = (activeTaxonomy.entityTypes[0]?.id || 'concept') as EntityKind

  const [name, setName] = useState('')
  const [entityKind, setEntityKind] = useState<EntityKind>('concept')
  const [role, setRole] = useState('')
  const [color, setColor] = useState(CONCEPT_COLORS[0])
  const [aliasesText, setAliasesText] = useState('')
  const [excludeText, setExcludeText] = useState('')
  const [summary, setSummary] = useState('')
  const [definition, setDefinition] = useState('')
  const [applicationSteps, setApplicationSteps] = useState('')
  const [commonPitfalls, setCommonPitfalls] = useState('')
  const [introducedInChapterId, setIntroducedInChapterId] = useState('__none__')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    if (concept) {
      setName(formatProfileTextField(concept.name))
      setEntityKind(resolveEntityKind(concept, 'nonfiction'))
      setRole(formatProfileTextField(concept.role))
      setColor(concept.color || CONCEPT_COLORS[defaultColorIndex % CONCEPT_COLORS.length])
      setAliasesText((concept.aliases || []).join(', '))
      setExcludeText((concept.excludeContexts || []).join(', '))
      setSummary(formatProfileTextField(concept.summary))
      setDefinition(formatProfileTextField(concept.definition))
      setApplicationSteps(formatProfileTextField(concept.applicationSteps))
      setCommonPitfalls(formatProfileTextField(concept.commonPitfalls))
      setIntroducedInChapterId(concept.introducedInChapterId || '__none__')
      setNotes(formatProfileTextField(concept.notes))
    } else {
      setName('')
      setEntityKind(defaultKind)
      setRole('')
      setColor(CONCEPT_COLORS[defaultColorIndex % CONCEPT_COLORS.length])
      setAliasesText('')
      setExcludeText('')
      setSummary('')
      setDefinition('')
      setApplicationSteps('')
      setCommonPitfalls('')
      setIntroducedInChapterId('__none__')
      setNotes('')
    }
  }, [open, concept, defaultColorIndex])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    try {
      const slug = name
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
      const id = concept?.id || slug || `concept-${Date.now()}`
      const aliases = aliasesText
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean)
      const excludeContexts = excludeText
        .split(',')
        .map((e) => e.trim())
        .filter(Boolean)

      await onSave({
        ...(concept || {}),
        id,
        name: name.trim(),
        entityKind,
        role: role.trim(),
        color,
        aliases,
        caseSensitive: false,
        excludeContexts: excludeContexts.length > 0 ? excludeContexts : undefined,
        summary: summary.trim(),
        definition: definition.trim() || undefined,
        applicationSteps: applicationSteps.trim() || undefined,
        commonPitfalls: commonPitfalls.trim() || undefined,
        introducedInChapterId:
          introducedInChapterId !== '__none__' ? introducedInChapterId : undefined,
        traits: concept?.traits || '',
        notes: notes.trim(),
      })
      onOpenChange(false)
    } catch(e) {setError(e instanceof Error?e.message:String(e))} finally {
      setSaving(false)
    }
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={
        concept
          ? isEn
            ? `Edit: ${concept.name}`
            : `Editar: ${concept.name}`
          : isEn
            ? 'New Concept, Practice, or Case'
            : 'Novo Conceito, Prática ou Caso'
      }
      description={
        isEn
          ? 'Define the core meaning, practical steps, common pitfalls, and aliases used to detect coverage across chapters.'
          : 'Defina o núcleo conceitual, passos práticos, armadilhas comuns e aliases curtos para mapear cobertura nos capítulos.'
      }
      maxWidthClass="max-w-2xl"
      footer={
        <>
          {error && <p className="text-destructive mr-auto text-xs" role="alert">{error}</p>}
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {isEn ? 'Cancel' : 'Cancelar'}
          </Button>
          <Button type="submit" form="concept-editor-form" disabled={saving || !name.trim()}>
            {saving ? (isEn ? 'Saving...' : 'Salvando...') : isEn ? 'Save' : 'Salvar'}
          </Button>
        </>
      }
    >
      <form id="concept-editor-form" onSubmit={handleSubmit} className="space-y-4">
        {concept?.scope==='collection' && <p className="rounded-lg bg-muted p-3 text-sm">{isEn?'Shared entry. Changes apply to the entire collection.':'Ficha compartilhada. As alterações valem para toda a coleção.'}</p>}
        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="concept-name">{isEn ? 'Title / Name' : 'Nome'}</Label>
            <Input
              id="concept-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isEn ? 'e.g. Self-Empathy' : 'Ex.: Autoempatia'}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label>{isEn ? 'Category' : 'Categoria'}</Label>
            <Select value={entityKind} onValueChange={(v) => setEntityKind(v as EntityKind)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {activeTaxonomy.entityTypes.map((typeSpec) => (
                  <SelectItem key={typeSpec.id} value={typeSpec.id}>
                    {typeSpec.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(() => {
              const currentSpec = activeTaxonomy.entityTypes.find((t) => t.id === entityKind)
              if (!currentSpec?.criteria) return null
              return (
                <p className="text-muted-foreground text-xs leading-snug">
                  {currentSpec.criteria}
                </p>
              )
            })()}
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>{isEn ? 'Introduced in chapter' : 'Capítulo introdutório'}</Label>
            {concept?.introducedInBookId && concept.introducedInBookId!==bookId ?
              <p className="text-sm">{isEn?'Managed in the original volume':'Gerenciado no volume de origem'} · {concept.introducedInBookId}</p> :
              <Select value={introducedInChapterId} onValueChange={(v) => v !== null && setIntroducedInChapterId(v)}>
              <SelectTrigger className="w-full [&>span]:truncate">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">
                  {isEn ? 'Not specified' : 'Não definido'}
                </SelectItem>
                {chapters.map((ch, idx) => (
                  <SelectItem key={ch.id} value={ch.id}>
                    {`C${idx + 1} · ${ch.title}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="concept-role">{isEn ? 'Pedagogical role' : 'Papel didático'}</Label>
            <Input
              id="concept-role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder={isEn ? 'e.g. Core pillar, Field exercise' : 'Ex.: Pilar central, Exercício prático'}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>{isEn ? 'Accent color' : 'Cor de destaque'}</Label>
          <div className="flex flex-wrap gap-2">
            {CONCEPT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`size-6 cursor-pointer rounded-full border-2 transition-transform ${
                  color === c ? 'scale-110 border-foreground' : 'border-transparent'
                }`}
                style={{ backgroundColor: c }}
                aria-label={c}
              />
            ))}
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="concept-aliases">
              {isEn ? 'Detection aliases (comma-separated)' : 'Aliases de detecção (separados por vírgula)'}
            </Label>
            <Input
              id="concept-aliases"
              value={aliasesText}
              onChange={(e) => setAliasesText(e.target.value)}
              placeholder={isEn ? 'self-empathy, inner pause' : 'autoempatia, pausa interior'}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="concept-exclude">
              {isEn ? 'Exclude contexts' : 'Ignorar contextos'}
            </Label>
            <Input
              id="concept-exclude"
              value={excludeText}
              onChange={(e) => setExcludeText(e.target.value)}
              placeholder={isEn ? 'phrases to ignore' : 'expressões a ignorar'}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="concept-summary">{isEn ? 'One-line summary' : 'Resumo curto'}</Label>
          <Input
            id="concept-summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder={isEn ? 'Concise overview for quick scanning' : 'Síntese rápida da ideia'}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="concept-definition">{isEn ? 'Core definition' : 'Definição central'}</Label>
          <Textarea
            id="concept-definition"
            rows={3}
            value={definition}
            onChange={(e) => setDefinition(e.target.value)}
            placeholder={
              isEn
                ? 'Precise definition the book establishes for this concept or practice...'
                : 'Definição precisa que o livro estabelece para este conceito ou prática...'
            }
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="concept-steps">{isEn ? 'Application steps' : 'Passos de aplicação'}</Label>
          <Textarea
            id="concept-steps"
            rows={3}
            value={applicationSteps}
            onChange={(e) => setApplicationSteps(e.target.value)}
            placeholder={
              isEn
                ? 'How the reader applies this in practice...'
                : 'Como o leitor aplica isso na prática...'
            }
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="concept-pitfalls">{isEn ? 'Common pitfalls' : 'Armadilhas comuns'}</Label>
          <Textarea
            id="concept-pitfalls"
            rows={2}
            value={commonPitfalls}
            onChange={(e) => setCommonPitfalls(e.target.value)}
            placeholder={
              isEn
                ? 'Misunderstandings or mistakes to avoid...'
                : 'Mal-entendidos ou erros frequentes a evitar...'
            }
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="concept-notes">{isEn ? 'Editorial notes' : 'Notas editoriais'}</Label>
          <Textarea
            id="concept-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </form>
    </AppDialog>
  )
}
