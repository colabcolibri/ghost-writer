import { useManuscript } from '../agent/ManuscriptContext'
import { TextQuote } from 'lucide-react'
import { CommandMenu } from '@ghost/ui/base'
import {
  Bold,
  Italic,
  Heading2,
  Quote,
  List,
  Link,
  Lightbulb,
  Table2,
  Eye,
  Pencil,
  Image,
  Superscript,
} from 'lucide-react'
import { useId, useRef, useState, useLayoutEffect, type RefObject } from 'react'
import { Button, Textarea } from '@/components'
import { SceneProse } from './SceneProse'

export function MarkdownField({
  value,
  onChange,
  label,
  bookId,
  images,
  en,
  field,
  id,
  scene,
  arrival = false,
  small = false,
  placeholder,
}: {
  value: string
  onChange: (text: string) => void
  label: string
  bookId: string
  scene?: { id: string; title: string }
  arrival?: boolean
  images: string[]
  en: boolean
  field?: RefObject<HTMLTextAreaElement | null>
  id?: string
  small?: boolean
  placeholder?: string
}) {
  const { attach } = useManuscript()
  const [excerpt, select] = useState('')
  const local = useRef<HTMLTextAreaElement>(null)
  const ref = field ?? local
  const hint = useId()
  const [preview, show] = useState(false)
  useLayoutEffect(() => {
    const target = ref.current
    if (!target || CSS.supports('field-sizing', 'content')) return
    const resize = () => {
      target.style.height = 'auto'
      target.style.height = target.scrollHeight + 2 + 'px'
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [value, preview, ref])
  const tools = [
    { icon: Bold, label: en ? 'Bold' : 'Negrito', before: '**', after: '**' },
    { icon: Italic, label: en ? 'Italic' : 'Itálico', before: '*', after: '*' },
    { icon: Heading2, label: en ? 'Heading' : 'Subtítulo', before: '## ', block: true },
    { icon: Quote, label: en ? 'Quote' : 'Citação', before: '> ', block: true },
    { icon: List, label: en ? 'List' : 'Lista', before: '- ', block: true },
    { icon: Link, label: 'Link', before: '[', after: '](https://)' },
    {
      icon: Lightbulb,
      label: en ? 'Callout' : 'Destaque',
      before: ':::callout[tip]\n',
      after: '\n:::',
      block: true,
    },
    {
      icon: Table2,
      label: en ? 'Table' : 'Tabela',
      before: '| ',
      after: ' | B |\n| --- | --- |\n| 1 | 2 |',
      block: true,
    },
    { icon: Superscript, label: en ? 'Footnote' : 'Nota de rodapé', before: '^[', after: ']' },
    {
      icon: Image,
      label: en ? 'Book image' : 'Imagem do livro',
      before: '![',
      after: '](assets/' + (en ? 'image' : 'imagem') + '.jpg)',
      block: true,
    },
  ]
  function insert(tool: (typeof tools)[number]) {
    const target = ref.current
    if (!target) return
    const { selectionStart: start, selectionEnd: end } = target
    const left = value.slice(0, start)
    const right = value.slice(end)
    const selected = value.slice(start, end) || tool.label
    const prefix = left + (tool.block && left && !left.endsWith('\n\n') ? '\n\n' : '') + tool.before
    const suffix =
      (tool.after ?? '') + (tool.block && right && !right.startsWith('\n\n') ? '\n\n' : '') + right
    onChange(prefix + selected + suffix)
    requestAnimationFrame(() => {
      target.focus()
      target.setSelectionRange(prefix.length, prefix.length + selected.length)
    })
  }
  return (
    <div className="min-w-0 overflow-hidden rounded-xl border bg-background focus-within:ring-2 focus-within:ring-ring/40">
      <div
        className="flex flex-wrap items-center gap-0.5 border-b bg-muted/40 p-1"
        role="group"
        aria-label={label + ' · Markdown'}
      >
        {!preview &&
          tools.map((tool) =>
            tool.icon === Image && images.length > 0 ? (
              <CommandMenu
                key={tool.label}
                title={tool.label}
                trigger={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    title={tool.label}
                    aria-label={tool.label}
                  >
                    <Image aria-hidden />
                  </Button>
                }
                sections={[
                  {
                    items: images.map((name) => ({
                      label: name,
                      run: () => insert({ ...tool, after: '](assets/' + name + ')' }),
                    })),
                  },
                ]}
              />
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                key={tool.label}
                title={tool.label}
                aria-label={tool.label}
                onClick={() => insert(tool)}
              >
                <tool.icon aria-hidden />
              </Button>
            ),
          )}
        {scene && !preview && (
          <Button
            size="sm"
            variant="ghost"
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const el = ref.current
              const text = el?.value.slice(el.selectionStart, el.selectionEnd)
              attach({ id: scene.id, title: scene.title, text: text?.trim() ? text : undefined })
            }}
          >
            <TextQuote />
            {excerpt.trim()
              ? en
                ? 'Quote selection'
                : 'Citar trecho'
              : en
                ? 'Ask about scene'
                : 'Citar cena'}
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="ml-auto"
          onClick={() => show(!preview)}
        >
          {preview ? <Pencil /> : <Eye />}
          {preview ? (en ? 'Edit' : 'Editar') : en ? 'Preview' : 'Prévia'}
        </Button>
      </div>
      {preview ? (
        <SceneProse
          className="min-h-24 p-5 font-serif text-lg leading-relaxed"
          text={arrival ? '' : value || placeholder || label}
          arrival={arrival ? value || placeholder || label : undefined}
          {...{ en, bookId }}
        />
      ) : (
        <Textarea
          id={id}
          ref={ref}
          aria-label={label}
          aria-describedby={hint}
          className={
            'field-sizing-content max-h-none resize-none overflow-hidden rounded-none border-0 px-4 py-3 font-serif leading-relaxed shadow-none focus-visible:ring-0 ' +
            (small ? 'min-h-24 md:text-base' : 'min-h-56 md:text-lg')
          }
          {...{ value, placeholder }}
          onSelect={(e) => {
            const el = e.currentTarget
            select(el.value.slice(el.selectionStart, el.selectionEnd))
          }}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return
            const index = ['b', 'i'].indexOf(e.key.toLowerCase())
            if (index >= 0) {
              e.preventDefault()
              insert(tools[index])
            }
          }}
        />
      )}
      <p id={hint} className="px-4 pb-2 text-xs text-muted-foreground">
        {en
          ? 'Markdown · Separate blocks with a blank line.'
          : 'Markdown · Separe os blocos com uma linha em branco.'}
      </p>
    </div>
  )
}
