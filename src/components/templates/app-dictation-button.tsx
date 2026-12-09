import { useEffect } from 'react'
import { Mic, MicOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSpeechDictation } from '@/hooks/use-speech-dictation'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/utils'

export interface AppDictationButtonProps {
  onTranscript: (text: string) => void
  onInterimChange?: (interim: string) => void
  onListeningChange?: (listening: boolean) => void
  onErrorChange?: (error: string | null) => void
  stopSignal?: number
  disabled?: boolean
  variant?: 'outline' | 'ghost'
  className?: string
}

export function AppDictationButton({
  onTranscript,
  onInterimChange,
  onListeningChange,
  onErrorChange,
  stopSignal,
  disabled,
  variant = 'outline',
  className,
}: AppDictationButtonProps) {
  const { locale, t } = useI18n()
  const lang = locale === 'en' ? 'en-US' : 'pt-BR'

  const { supported, listening, interimText, error, stop, toggle } = useSpeechDictation({
    lang,
    onFinalTranscript: onTranscript,
  })

  useEffect(() => {
    onInterimChange?.(interimText)
  }, [interimText, onInterimChange])

  useEffect(() => {
    onListeningChange?.(listening)
  }, [listening, onListeningChange])

  useEffect(() => {
    onErrorChange?.(error)
  }, [error, onErrorChange])

  useEffect(() => {
    if (stopSignal) {
      stop()
    }
  }, [stopSignal, stop])

  if (!supported) return null

  return (
    <Button
      type="button"
      size="icon"
      variant={listening ? 'destructive' : variant}
      disabled={disabled}
      onClick={toggle}
      title={error ? `${t('common.dictateStart')} (${error})` : listening ? t('common.dictateStop') : t('common.dictateStart')}
      className={cn(
        'size-9 shrink-0 transition-all',
        listening && 'animate-pulse',
        className,
      )}
    >
      {listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
    </Button>
  )
}
