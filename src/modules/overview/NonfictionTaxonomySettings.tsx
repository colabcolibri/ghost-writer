import { useState } from 'react'
import { Check, Plus, Sparkles, Trash2 } from 'lucide-react'
import { Badge, Button, Input, Label } from '@/components'
import {
  NONFICTION_REFERENCE_VERIFICATION_CRITERIA,
  getEntityTypeBadgeClass,
  slugifyEntityTypeId,
  type EditableNonfictionEntityType,
} from '@/lib/nonfiction-taxonomy'

interface NonfictionTaxonomySettingsProps {
  entityTypes: EditableNonfictionEntityType[]
  verificationCriteria: string[]
  isEn: boolean
  onChangeEntityTypes: (next: EditableNonfictionEntityType[]) => void
  onChangeVerificationCriteria: (next: string[]) => void
}

export function NonfictionTaxonomySettings({
  entityTypes,
  verificationCriteria,
  isEn,
  onChangeEntityTypes,
  onChangeVerificationCriteria,
}: NonfictionTaxonomySettingsProps) {
  const [newLabel, setNewLabel] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [newCriteria, setNewCriteria] = useState('')
  const [newVerification, setNewVerification] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  function toggleType(id: string) {
    const activeCount = entityTypes.filter((t) => t.enabled).length
    const target = entityTypes.find((t) => t.id === id)
    if (target?.enabled && activeCount <= 1) return
    onChangeEntityTypes(
      entityTypes.map((t) => (t.id === id ? { ...t, enabled: !t.enabled } : t)),
    )
  }

  function updateTypeField(id: string, field: 'label' | 'description' | 'criteria', value: string) {
    onChangeEntityTypes(
      entityTypes.map((t) => (t.id === id ? { ...t, [field]: value } : t)),
    )
  }

  function removeCustomType(id: string) {
    onChangeEntityTypes(entityTypes.filter((t) => t.id !== id))
  }

  function handleAddCustomType() {
    const label = newLabel.trim()
    if (!label) return
    const id = slugifyEntityTypeId(label)
    if (!id || entityTypes.some((t) => t.id === id)) return
    onChangeEntityTypes([
      ...entityTypes,
      {
        id,
        label,
        description: newDesc.trim(),
        criteria: newCriteria.trim(),
        enabled: true,
        isReference: false,
      },
    ])
    setNewLabel('')
    setNewDesc('')
    setNewCriteria('')
  }

  function handleAddVerification(text?: string) {
    const clean = (text ?? newVerification).trim()
    if (!clean || verificationCriteria.includes(clean)) return
    onChangeVerificationCriteria([...verificationCriteria, clean])
    if (!text) setNewVerification('')
  }

  function handleRemoveVerification(index: number) {
    onChangeVerificationCriteria(verificationCriteria.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-6">
      {/* Section 1: Entity Types */}
      <div className="space-y-3">
        <div className="space-y-1">
          <h4 className="font-serif text-sm font-semibold">
            {isEn ? 'Structuring Entity Types' : 'Tipos de Ficha Estruturantes'}
          </h4>
          <p className="text-muted-foreground text-xs leading-relaxed">
            {isEn
              ? 'Enable the built-in references that fit this book or add custom types. Both you and the AI (via MCP) use these types and inclusion criteria.'
              : 'Ative os padrões de referência que fazem sentido para este livro ou adicione novos tipos. Tanto você quanto a IA (via MCP) seguem esses tipos e critérios.'}
          </p>
        </div>

        <div className="divide-y rounded-xl border">
          {entityTypes.map((item) => {
            const isExpanded = expandedId === item.id
            return (
              <div key={item.id} className="space-y-2.5 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => toggleType(item.id)}
                      aria-pressed={item.enabled}
                      className={`flex size-5 shrink-0 cursor-pointer items-center justify-center rounded border transition-colors ${
                        item.enabled
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-muted-foreground/40 bg-background hover:border-primary/60'
                      }`}
                    >
                      {item.enabled && <Check className="size-3.5" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`text-sm font-medium ${!item.enabled ? 'text-muted-foreground' : ''}`}>
                          {item.label}
                        </span>
                        <Badge
                          variant="outline"
                          className={`font-mono text-[10px] ${getEntityTypeBadgeClass(item.id)}`}
                        >
                          {item.id}
                        </Badge>
                        {item.isReference && (
                          <Badge variant="outline" className="text-muted-foreground text-[10px]">
                            {isEn ? 'Reference' : 'Padrão'}
                          </Badge>
                        )}
                      </div>
                      {item.description && !isExpanded && (
                        <p className="text-muted-foreground mt-0.5 truncate text-xs">
                          {item.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs"
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                    >
                      {isExpanded
                        ? isEn
                          ? 'Done'
                          : 'Fechar'
                        : isEn
                          ? 'Criteria'
                          : 'Critérios'}
                    </Button>
                    {!item.isReference && (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="text-muted-foreground hover:text-destructive size-7"
                        onClick={() => removeCustomType(item.id)}
                        title={isEn ? 'Remove custom type' : 'Remover tipo customizado'}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="bg-muted/30 grid gap-2.5 rounded-lg border p-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-[11px]">{isEn ? 'Display label' : 'Nome exibido'}</Label>
                      <Input
                        value={item.label}
                        onChange={(e) => updateTypeField(item.id, 'label', e.target.value)}
                        className="h-8 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">{isEn ? 'Description' : 'Descrição'}</Label>
                      <Input
                        value={item.description || ''}
                        onChange={(e) => updateTypeField(item.id, 'description', e.target.value)}
                        placeholder={isEn ? 'What this type represents...' : 'O que este tipo representa...'}
                        className="h-8 text-xs"
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label className="text-[11px]">
                        {isEn ? 'Inclusion criteria (for you & AI)' : 'Critério de inclusão (para você e a IA)'}
                      </Label>
                      <Input
                        value={item.criteria || ''}
                        onChange={(e) => updateTypeField(item.id, 'criteria', e.target.value)}
                        placeholder={
                          isEn
                            ? 'When should an item be registered under this type?'
                            : 'Quando um item deve (ou não deve) ser cadastrado neste tipo?'
                        }
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Add Custom Type */}
        <div className="bg-surface/40 space-y-2.5 rounded-xl border border-dashed p-3">
          <div className="text-xs font-medium">
            {isEn ? 'Add custom type' : 'Adicionar novo tipo customizado'}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder={isEn ? 'Name (e.g. Key Question, Tool)' : 'Nome (ex.: Pergunta-Chave, Ferramenta)'}
              className="h-8 text-xs"
            />
            <Input
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder={isEn ? 'Short description (optional)' : 'Descrição curta (opcional)'}
              className="h-8 text-xs"
            />
          </div>
          <div className="flex gap-2">
            <Input
              value={newCriteria}
              onChange={(e) => setNewCriteria(e.target.value)}
              placeholder={
                isEn
                  ? 'Inclusion criteria (optional)'
                  : 'Critério de quando cadastrar (opcional)'
              }
              className="h-8 flex-1 text-xs"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  handleAddCustomType()
                }
              }}
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="h-8 gap-1 text-xs"
              disabled={!newLabel.trim()}
              onClick={handleAddCustomType}
            >
              <Plus className="size-3.5" />
              {isEn ? 'Add' : 'Adicionar'}
            </Button>
          </div>
        </div>
      </div>

      {/* Section 2: Book-specific Verification Criteria */}
      <div className="space-y-3 border-t pt-5">
        <div className="space-y-1">
          <h4 className="flex items-center gap-1.5 font-serif text-sm font-semibold">
            <Sparkles className="text-primary size-3.5" />
            {isEn ? 'Extra Verification Criteria (AI & Audits)' : 'Critérios Extras de Verificação (IA & Auditorias)'}
          </h4>
          <p className="text-muted-foreground text-xs leading-relaxed">
            {isEn
              ? 'Define specific editorial checks for this book. Available to AI agents via MCP.'
              : 'Defina pontos extras que a IA deve checar nas revisões deste livro (expostos via MCP).'}
          </p>
        </div>

        {verificationCriteria.length > 0 && (
          <div className="space-y-1.5">
            {verificationCriteria.map((rule, idx) => (
              <div
                key={`${idx}-${rule.slice(0, 20)}`}
                className="bg-surface/40 flex items-start justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
              >
                <span className="leading-relaxed">{rule}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveVerification(idx)}
                  className="text-muted-foreground hover:text-destructive shrink-0 cursor-pointer p-0.5"
                  aria-label={isEn ? 'Remove criterion' : 'Remover critério'}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex gap-2">
          <Input
            value={newVerification}
            onChange={(e) => setNewVerification(e.target.value)}
            placeholder={
              isEn
                ? 'Add a verification rule for this book...'
                : 'Adicionar critério de verificação para este livro...'
            }
            className="h-8 flex-1 text-xs"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                handleAddVerification()
              }
            }}
          />
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-8 gap-1 text-xs"
            disabled={!newVerification.trim()}
            onClick={() => handleAddVerification()}
          >
            <Plus className="size-3.5" />
            {isEn ? 'Add' : 'Adicionar'}
          </Button>
        </div>

        {/* Reference suggestions */}
        <div className="space-y-1.5">
          <span className="text-muted-foreground text-[11px] font-medium">
            {isEn ? 'Reference suggestions (click to add):' : 'Sugestões de referência (clique para adicionar):'}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {NONFICTION_REFERENCE_VERIFICATION_CRITERIA.filter(
              (ref) => !verificationCriteria.includes(ref),
            ).map((ref) => (
              <button
                key={ref}
                type="button"
                onClick={() => handleAddVerification(ref)}
                className="bg-muted/40 hover:bg-primary/10 hover:text-primary cursor-pointer rounded-md border px-2 py-1 text-left text-[11px] transition-colors"
              >
                + {ref}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
