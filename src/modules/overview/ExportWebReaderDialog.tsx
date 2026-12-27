import type { BookBundle } from '@/types/book'
import { useState } from 'react'
import { CheckCircle2, Download, FolderDown, Globe, Loader2, Shield } from 'lucide-react'
import { AppDialog, Button, Input, Label, Switch } from '@/components'
import { useI18n } from '@/i18n'

interface ExportWebReaderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  beforeExport: () => Promise<boolean>
  bundle: BookBundle
}

export function ExportWebReaderDialog({
  open,
  onOpenChange,
  bundle,
  beforeExport,
}: ExportWebReaderDialogProps) {
  const { t } = useI18n()
  const { id: bookId, title: bookTitle, chapters } = bundle.meta
  const body = chapters.filter((ch) => !ch.kind || ch.kind === 'chapter')
  const empty = body.filter((ch) => !bundle.chaptersContent[ch.id]?.trim())
  const pending = body.filter((ch) => ch.status !== 'pronto')
  const [edition, setEdition] = useState(false)
  const [accessCode, setAccessCode] = useState('')
  const [protectCopy, setProtectCopy] = useState(false)
  const [exportingMode, setExportingMode] = useState<'zip' | 'folder' | 'osmo' | null>(null)
  const [resultMessage, setResultMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function handleExport(mode: 'zip' | 'folder' | 'osmo') {
    setExportingMode(mode)
    setResultMessage(null)
    setErrorMessage(null)
    try {
      if (!(await beforeExport())) throw Error(t('app.saveError'))
      const res = await fetch(`/api/books/${encodeURIComponent(bookId)}/export-reader`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          ...(mode === 'osmo' ? {} : { accessCode: accessCode.trim() || undefined, protectCopy }),
        }),
      })
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(err.error || `HTTP ${res.status}`)
      }

      if (mode !== 'folder') {
        const blob = await res.blob()
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = mode === 'osmo' ? `osmo-${bookId}.zip` : `gw-reader-${bookId}.zip`
        document.body.appendChild(a)
        a.click()
        a.remove()
        URL.revokeObjectURL(url)
        setResultMessage(
          mode === 'osmo'
            ? t('overview.editionDone')
            : t('overview.exportReaderZipDone', { file: `gw-reader-${bookId}.zip` }),
        )
      } else {
        const data = (await res.json()) as { outputDir: string; fileCount: number }
        setResultMessage(
          t('overview.exportReaderFolderDone', {
            dir: data.outputDir,
            count: data.fileCount,
          }),
        )
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : t('overview.exportReaderError'))
    } finally {
      setExportingMode(null)
    }
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('overview.exportReaderTitle')}
      description={t('overview.exportReaderDesc', { title: bookTitle })}
      maxWidthClass="w-[94vw] sm:max-w-2xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.close')}
          </Button>
          {edition ? (
            <Button disabled={exportingMode !== null} onClick={() => void handleExport('osmo')}>
              <Download className="size-4" />
              {t('overview.exportEdition')}
            </Button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={exportingMode !== null}
                onClick={() => void handleExport('folder')}
              >
                {exportingMode === 'folder' ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <FolderDown className="size-4" />
                )}
                {t('overview.exportReaderSaveFolder')}
              </Button>
              <Button
                type="button"
                disabled={exportingMode !== null}
                onClick={() => void handleExport('zip')}
              >
                {exportingMode === 'zip' ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Download className="size-4" />
                )}
                {t('overview.exportReaderDownloadZip')}
              </Button>
            </div>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
          {[false, true].map((value) => (
            <Button
              key={String(value)}
              variant={edition === value ? 'outline' : 'ghost'}
              aria-pressed={edition === value}
              disabled={exportingMode !== null}
              onClick={() => {
                setEdition(value)
                setErrorMessage(null)
                setResultMessage(null)
              }}
            >
              {t(value ? 'overview.editionTab' : 'overview.readerTab')}
            </Button>
          ))}
        </div>
        <section className="space-y-2 rounded-xl border p-4 text-sm">
          <h3 className="font-semibold">{t('overview.exportCheck', { count: body.length })}</h3>
          <p className="text-muted-foreground">
            {t('overview.exportPending', { count: pending.length })}
          </p>
          {!!empty.length && (
            <p className="font-medium">
              {t('overview.exportEmpty')} · {empty.map((ch) => ch.title).join(', ')}
            </p>
          )}
        </section>
        {edition ? (
          <p className="text-sm leading-relaxed">{t('overview.editionInfo')}</p>
        ) : (
          <>
            {/* What's included */}
            <div className="bg-surface/40 space-y-2 rounded-xl border p-4 text-sm">
              <p className="flex items-center gap-1.5 font-semibold tracking-wide uppercase opacity-75">
                <Globe className="size-3.5" />
                {t('overview.exportReaderWhatsIncluded')}
              </p>
              <ul className="text-muted-foreground list-disc space-y-1 pl-4 leading-relaxed">
                <li>{t('overview.exportReaderBulletServer')}</li>
                <li>{t('overview.exportReaderBulletProgress')}</li>
                <li>{t('overview.exportReaderBulletDeploy')}</li>
              </ul>
            </div>

            {/* Protection options */}
            <div className="bg-surface/40 space-y-3.5 rounded-xl border p-4">
              <p className="flex items-center gap-1.5 text-sm font-semibold tracking-wide uppercase opacity-75">
                <Shield className="size-3.5" />
                {t('overview.exportReaderProtectionTitle')}
              </p>

              <div className="space-y-1.5">
                <Label htmlFor="reader-access-code" className="text-sm">
                  {t('overview.exportReaderAccessCode')}
                </Label>
                <Input
                  id="reader-access-code"
                  type="password"
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value)}
                  placeholder={t('overview.exportReaderAccessCodePh')}
                />
                <p className="text-muted-foreground text-sm">
                  {t('overview.exportReaderAccessCodeHint')}
                </p>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                <Switch
                  aria-label={t('overview.exportReaderProtectCopy')}
                  checked={protectCopy}
                  onCheckedChange={setProtectCopy}
                />
                <span className="leading-relaxed">
                  <strong className="font-medium">{t('overview.exportReaderProtectCopy')}</strong>
                  <span className="text-muted-foreground block text-sm">
                    {t('overview.exportReaderProtectCopyHint')}
                  </span>
                </span>
              </label>
            </div>
          </>
        )}
        {resultMessage && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
            <span className="break-all leading-relaxed">{resultMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-sm text-rose-700 dark:text-rose-300">
            {errorMessage}
          </div>
        )}
      </div>
    </AppDialog>
  )
}
