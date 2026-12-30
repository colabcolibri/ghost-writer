import { CommandMenu } from '@ghost/ui/base'
import { ChevronDown, Languages, Moon, Palette, Plug, Server, Settings, Settings2, Sun } from 'lucide-react'
import { Button } from '@/components'
import type { ThemeMode } from '@/hooks/use-theme'
import { useI18n } from '@/i18n'

interface StudioHeaderMenuProps {
  theme: ThemeMode
  onToggleTheme: () => void
  onAI: () => void
  onOpenSettings: () => void
  onOpenStylesheet: () => void
  onConnections?: () => void
  onOpenMcpDocs?: () => void
}

export function StudioHeaderMenu({
  theme,
  onToggleTheme,
  onAI,
  onOpenSettings,
  onOpenStylesheet,
  onConnections,
  onOpenMcpDocs,
}: StudioHeaderMenuProps) {
  const { t, locale, setLocale } = useI18n()
  const isEn = locale === 'en'
  const studio = isEn ? 'Preferences' : 'Preferências'
  return (
    <CommandMenu
      title={studio}
      trigger={
        <Button variant="ghost" size="sm" aria-label={studio} className="gap-1.5 px-2 text-xs">
          <Settings2 />
          <span className="hidden lg:inline">{studio}</span>
          <ChevronDown className="hidden size-3 lg:inline" />
        </Button>
      }
      sections={[
        {
          items: [
            {
              label: isEn ? 'Artificial intelligence' : 'Inteligência artificial',
              icon: <Settings2 />,
              run: onAI,
            },
            onConnections && { label: isEn ? 'MCP connections' : 'Conexões MCP', icon: <Plug />, run: onConnections },
            { label: t('library.settings'), icon: <Settings />, run: onOpenSettings },
          ],
        },
        {
          title: isEn ? 'Advanced' : 'Avançado',
          items: [
            { label: t('library.stylesheet'), icon: <Palette />, run: onOpenStylesheet },
            onOpenMcpDocs && {
              label: isEn ? 'MCP Architecture & Guide' : 'Arquitetura e guia MCP',
              icon: <Server />,
              run: onOpenMcpDocs,
            },
          ],
        },
        {
          title: 'Interface',
          items: [
            {
              label:
                theme === 'dark'
                  ? isEn
                    ? 'Use light theme'
                    : 'Usar tema claro'
                  : isEn
                    ? 'Use dark theme'
                    : 'Usar tema escuro',
              icon: theme === 'dark' ? <Sun /> : <Moon />,
              run: onToggleTheme,
            },
            {
              label: isEn ? 'Mudar para português' : 'Switch to English',
              icon: <Languages />,
              trailing: isEn ? 'PT' : 'EN',
              run: () => setLocale(isEn ? 'pt-BR' : 'en'),
            },
          ],
        },
      ]}
    />
  )
}
