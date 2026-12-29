import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { BrandLogo, Button } from '@/components'
import { AppLanguageToggle, useI18n } from '@/i18n'
import type { HomeTrack } from './home-tracks'

interface HomeHeaderProps {
  activePortal: HomeTrack | null
  githubUrl: string
  isEn: boolean
  onBackToOpening: () => void
  onOpenStudio: () => void
}

export function HomeHeader({
  activePortal,
  githubUrl,
  isEn,
  onBackToOpening,
  onOpenStudio,
}: HomeHeaderProps) {
  const { t } = useI18n()

  return (
    <header className="border-border/50 bg-background/75 sticky top-0 z-30 shrink-0 border-b backdrop-blur-md">
      <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-2 px-3 sm:px-8">
        <div className="flex items-center gap-4">
          {activePortal ? (
            <button
              type="button"
              onClick={onBackToOpening}
              className="text-muted-foreground hover:text-foreground inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium tracking-wider uppercase transition-colors"
            >
              <ArrowLeft className="size-4" />
              {isEn ? 'Opening' : 'Abertura'}
            </button>
          ) : (
            <BrandLogo className="max-sm:[&_span:last-child]:hidden" />
          )}
        </div>

        {activePortal && (
          <nav className="text-muted-foreground hidden items-center gap-5 text-sm font-medium lg:flex">
            <a href="#livro-jogo" className="hover:text-foreground transition-colors">
              {t('home.gamebookNav')}
            </a>
            <a href="#como-funciona" className="hover:text-foreground transition-colors">
              {isEn ? 'How it works' : 'Como funciona'}
            </a>
            <a href="#galeria" className="hover:text-foreground transition-colors">
              {isEn ? 'In practice' : 'Na prática'}
            </a>
            <a href="#mcp" className="hover:text-foreground transition-colors">
              {isEn ? 'Your AI' : 'Sua IA'}
            </a>
            {activePortal === 'fiction' && (
              <a href="#edicao" className="hover:text-foreground transition-colors">
                {t('home.navExample')}
              </a>
            )}
          </nav>
        )}

        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-foreground hidden text-xs sm:inline-flex"
            nativeButton={false}
            render={<a href={githubUrl} target="_blank" rel="noopener noreferrer" />}
          >
            {t('home.githubLabel')}
            <ArrowUpRight className="size-3.5" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="rounded-full px-2 text-xs sm:px-4"
            onClick={onOpenStudio}
          >
            {t('home.openStudio')}
          </Button>
          <AppLanguageToggle showLabel={false} />
        </div>
      </div>
    </header>
  )
}
