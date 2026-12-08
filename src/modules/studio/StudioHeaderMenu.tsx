import { useEffect, useRef, useState } from 'react'
import { Languages, Moon, MoreHorizontal, Palette, Settings, Sun } from 'lucide-react'
import { Button } from '@/components'
import type { ThemeMode } from '@/hooks/use-theme'
import { useI18n } from '@/i18n'

interface StudioHeaderMenuProps {
  theme: ThemeMode
  onToggleTheme: () => void
  onOpenSettings: () => void
  onOpenStylesheet: () => void
}

export function StudioHeaderMenu({
  theme,
  onToggleTheme,
  onOpenSettings,
  onOpenStylesheet,
}: StudioHeaderMenuProps) {
  const { t, locale, setLocale } = useI18n()
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    function handleOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleKey)
    return () => {
      window.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleKey)
    }
  }, [open])

  const isEn = locale === 'en'

  return (
    <div ref={menuRef} className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8"
        title={t('app.openSettings')}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <MoreHorizontal className="size-4" />
      </Button>

      {open && (
        <div className="bg-popover text-popover-foreground absolute top-full right-0 z-50 mt-1.5 w-60 rounded-xl border p-1.5 shadow-lg">
          {/* Quick UI Language row */}
          <div className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs">
            <span className="text-muted-foreground flex items-center gap-2">
              <Languages className="size-3.5" />
              {t('common.uiLanguageShort')}
            </span>
            <div className="bg-muted flex rounded-md p-0.5">
              <button
                type="button"
                onClick={() => setLocale('pt-BR')}
                className={`cursor-pointer rounded px-2 py-0.5 text-xs font-medium transition-colors ${
                  locale === 'pt-BR'
                    ? 'bg-background text-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                PT
              </button>
              <button
                type="button"
                onClick={() => setLocale('en')}
                className={`cursor-pointer rounded px-2 py-0.5 text-xs font-medium transition-colors ${
                  locale === 'en'
                    ? 'bg-background text-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                EN
              </button>
            </div>
          </div>

          {/* Theme toggle row */}
          <button
            type="button"
            onClick={() => {
              onToggleTheme()
              setOpen(false)
            }}
            className="hover:bg-accent flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors"
          >
            <span className="flex items-center gap-2">
              {theme === 'dark' ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
              {isEn ? 'Theme' : 'Tema'}
            </span>
            <span className="text-muted-foreground">
              {theme === 'dark' ? (isEn ? 'Dark' : 'Escuro') : isEn ? 'Light' : 'Claro'}
            </span>
          </button>

          <div className="bg-border/70 my-1 h-px" />

          {/* Settings */}
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onOpenSettings()
            }}
            className="hover:bg-accent flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors"
          >
            <Settings className="size-3.5" />
            <span>{t('library.settings')}</span>
          </button>

          {/* Stylesheet */}
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onOpenStylesheet()
            }}
            className="hover:bg-accent flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors"
          >
            <Palette className="size-3.5" />
            <span>{t('library.stylesheet')}</span>
          </button>
        </div>
      )}
    </div>
  )
}
