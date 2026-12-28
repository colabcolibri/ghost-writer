import { useState } from 'react'
import { Brain, Feather, Plus } from 'lucide-react'
import {
  AppConfirmDialog,
  AppDialog,
  AppSelect,
  Button,
  Input,
  Label,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components'
import { useI18n } from '@/i18n'
import { useCoauthorResource } from './use-coauthor-resource'
import Memory from './CoauthorMemory'
import type { WorkshopProps } from './CoauthorTools'

type Skill = {
  id: string
  slug: string
  version: string
  name: string
  description: string
  body: string
  builtin: boolean
  custom: boolean
}
type Props = WorkshopProps & { close: () => void }
const blank = { name: '', description: '', body: '' }

function Skills({ onChoose, close }: Props) {
  const { t } = useI18n()
  const { rows, busy, error, save } = useCoauthorResource<Skill>('skills')
  const [id, setId] = useState('')
  const [edit, setEdit] = useState<typeof blank | null>(null)
  const [confirm, setConfirm] = useState(false)
  const selected = rows.find((x) => x.id === id) ?? rows[0]
  const action = selected?.builtin ? t('workshop.restore') : t('common.delete')
  const target = selected ? { id: selected.id, version: selected.version } : {}
  async function submit(reset = false) {
    const next = await save({ ...(id ? target : {}), ...edit, action: reset ? 'reset' : 'save' })
    if (!next) return
    setId(
      (reset || id ? next.find((s) => s.id === id) : next.find((s) => !rows.some((r) => r.id === s.id)))
        ?.id ?? '',
    )
    setEdit(null)
  }
  return (
    <section className="space-y-4">
      {edit ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <Label htmlFor="skill-name">{t('workshop.name')}</Label>
          <Input
            id="skill-name"
            value={edit.name}
            required
            maxLength={100}
            onChange={(e) => setEdit({ ...edit, name: e.target.value })}
          />
          <Label htmlFor="skill-purpose">{t('workshop.purpose')}</Label>
          <Input
            id="skill-purpose"
            value={edit.description}
            required
            maxLength={400}
            onChange={(e) => setEdit({ ...edit, description: e.target.value })}
          />
          <Label htmlFor="skill-body">{t('workshop.instructions')}</Label>
          <Textarea
            id="skill-body"
            className="min-h-52"
            value={edit.body}
            required
            maxLength={16000}
            onChange={(e) => setEdit({ ...edit, body: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" disabled={busy} onClick={() => setEdit(null)}>
              {t('common.cancel')}
            </Button>
            <Button disabled={busy} type="submit">
              {t('common.save')}
            </Button>
          </div>
        </form>
      ) : (
        <>
          <p className="text-muted-foreground">{t('workshop.skillHelp')}</p>
          <div className="flex gap-2">
            <AppSelect
              className="min-w-0 flex-1"
              ariaLabel={t('workshop.skills')}
              value={selected?.id ?? ''}
              onValueChange={setId}
              options={rows.map((s) => ({ value: s.id, label: s.name }))}
            />
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setId('')
                setEdit(blank)
              }}
            >
              <Plus />
              {t('workshop.create')}
            </Button>
          </div>
          {selected && (
            <>
              <p>{selected.description}</p>
              <div className="rounded-xl border bg-muted/30 p-4 whitespace-pre-wrap break-words">
                {selected.body}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                {selected.custom && (
                  <Button
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      setId(selected.id)
                      setConfirm(true)
                    }}
                  >
                    {action}
                  </Button>
                )}
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    setId(selected.id)
                    setEdit({
                      name: selected.name,
                      description: selected.description,
                      body: selected.body,
                    })
                  }}
                >
                  {t('common.edit')}
                </Button>
                {onChoose && (
                  <Button
                    disabled={busy}
                    onClick={() => {
                      onChoose({ slug: selected.slug, name: selected.name })
                      close()
                    }}
                  >
                    {t('workshop.apply')}
                  </Button>
                )}
              </div>
              <AppConfirmDialog
                open={confirm}
                onOpenChange={setConfirm}
                title={action}
                description={selected.name}
                confirmLabel={action}
                onConfirm={() => submit(true)}
              />
            </>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </section>
  )
}
export default function CoauthorWorkshop(props: Props) {
  const { t } = useI18n()
  const [tab, setTab] = useState('memory')
  const [visited, setVisited] = useState(false)
  return (
    <AppDialog
      open
      onOpenChange={(open) => {
        if (!open) props.close()
      }}
      title={t('workshop.title')}
      maxWidthClass="w-[94vw] sm:max-w-2xl"
    >
      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(value)
          setVisited(true)
        }}
        className="space-y-3 text-sm"
      >
        <TabsList>
          <TabsTrigger value="memory">
            <Brain />
            {t('workshop.memory')}
          </TabsTrigger>
          <TabsTrigger value="skills">
            <Feather />
            {t('workshop.skills')}
          </TabsTrigger>
        </TabsList>
        <div hidden={tab !== 'memory'}>
          <Memory {...props} />
        </div>
        <div hidden={tab !== 'skills'}>{visited && <Skills {...props} />}</div>
      </Tabs>
    </AppDialog>
  )
}
