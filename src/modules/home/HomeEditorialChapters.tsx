import type { EditorialChapterItem } from './home-tracks'

interface HomeEditorialChaptersProps {
  eyebrow: string
  title: string
  chapters: EditorialChapterItem[]
}

export function HomeEditorialChapters({
  eyebrow,
  title,
  chapters,
}: HomeEditorialChaptersProps) {
  return (
    <section className="py-16 md:py-24">
      <div className="mb-12 max-w-xl space-y-3">
        <p className="text-primary text-xs font-medium tracking-[0.2em] uppercase">{eyebrow}</p>
        <h2 className="font-serif text-3xl leading-[1.12] font-normal tracking-tight sm:text-4xl">
          {title}
        </h2>
      </div>

      <div className="border-border/70 divide-border/70 divide-y border-y">
        {chapters.map((item) => (
          <div
            key={item.roman}
            className="grid gap-6 py-10 md:grid-cols-12 md:items-baseline"
          >
            <div className="flex items-baseline gap-4 md:col-span-4">
              <span className="font-serif text-primary/80 text-3xl italic">{item.roman}</span>
              <span className="text-muted-foreground text-xs tracking-[0.18em] uppercase">
                {item.eyebrow}
              </span>
            </div>
            <div className="space-y-3 md:col-span-8">
              <h3 className="font-serif text-2xl font-normal tracking-tight sm:text-3xl">
                {item.title}
              </h3>
              <p className="text-muted-foreground max-w-2xl text-base leading-relaxed sm:text-lg">
                {item.desc}
              </p>
              <p className="text-primary/90 font-serif pt-1 text-lg italic sm:text-xl">
                {item.note}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
