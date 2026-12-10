import { BookOpen, GitBranch, History, Layers, Mic, Sparkles } from 'lucide-react'
import type { EditorialChapterItem } from './home-tracks'

interface HomeEditorialChaptersProps {
  eyebrow: string
  title: string
  chapters: EditorialChapterItem[]
}

const CHAPTER_ICONS = [Mic, GitBranch, Sparkles, Layers, History, BookOpen]

export function HomeEditorialChapters({
  eyebrow,
  title,
  chapters,
}: HomeEditorialChaptersProps) {
  return (
    <section className="py-12 md:py-18">
      <div className="mb-10 max-w-2xl space-y-2.5">
        <p className="text-primary text-sm font-medium tracking-[0.18em] uppercase">{eyebrow}</p>
        <h2 className="font-serif text-3xl leading-[1.12] font-normal tracking-tight sm:text-4xl">
          {title}
        </h2>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {chapters.map((item, index) => {
          const Icon = CHAPTER_ICONS[index % CHAPTER_ICONS.length]
          const isFeatured = index === 0
          return (
            <div
              key={item.roman}
              className={`editorial-sheet group border-border/70 bg-card/70 hover:border-primary/40 hover:bg-card relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border p-6 transition-all duration-300 hover:-translate-y-0.5 sm:p-7 ${
                isFeatured ? 'md:col-span-2 md:flex-row md:items-center md:gap-8' : ''
              }`}
            >
              {/* Subtle Roman numeral watermark */}
              <span
                aria-hidden
                className="font-serif text-primary/[0.06] group-hover:text-primary/[0.12] pointer-events-none absolute -top-3 right-5 text-7xl leading-none italic transition-colors select-none"
              >
                {item.roman}
              </span>

              <div className={`relative space-y-3 ${isFeatured ? 'md:flex-1' : ''}`}>
                <div className="flex items-center gap-2.5">
                  <span className="border-primary/25 bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg border">
                    <Icon className="size-4.5" />
                  </span>
                  <span className="text-muted-foreground text-sm font-medium tracking-[0.14em] uppercase">
                    {item.eyebrow}
                  </span>
                </div>

                <h3 className="font-serif text-2xl leading-snug font-normal tracking-tight sm:text-[1.65rem]">
                  {item.title}
                </h3>

                <p className="text-muted-foreground text-base leading-relaxed sm:text-lg">
                  {item.desc}
                </p>
              </div>

              <p
                className={`text-primary/90 relative font-serif text-base italic sm:text-lg ${
                  isFeatured
                    ? 'border-border/50 md:max-w-xs md:border-l md:pl-6'
                    : 'border-border/40 border-t pt-3'
                }`}
              >
                {item.note}
              </p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
