import fs from 'node:fs/promises'
import path from 'node:path'

const ROOT_DIR = process.cwd()
const BOOKS_DIR = path.join(ROOT_DIR, 'books')
const OUT_DIR = path.join(ROOT_DIR, 'public', 'published')

/**
 * Explicit allowlist of top-level folders inside `books/` that should be
 * published to `public/published/` (GitHub Pages / public showcase).
 * Any other local book stays 100% private in the local Studio.
 */
const PUBLIC_BOOK_FOLDERS = new Set(['a-arte-da-escuta'])

function countWords(text) {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

async function copyDirIfExists(src, dest) {
  try {
    const entries = await fs.readdir(src, { withFileTypes: true })
    await fs.mkdir(dest, { recursive: true })
    for (const entry of entries) {
      const srcPath = path.join(src, entry.name)
      const destPath = path.join(dest, entry.name)
      if (entry.isDirectory()) {
        await copyDirIfExists(srcPath, destPath)
      } else if (entry.isFile()) {
        await fs.copyFile(srcPath, destPath)
      }
    }
  } catch {
    // Ignore missing assets folder
  }
}

async function publishAll() {
  await fs.rm(OUT_DIR, { recursive: true, force: true })
  await fs.mkdir(OUT_DIR, { recursive: true })

  let bookEntries = []
  try {
    bookEntries = await fs.readdir(BOOKS_DIR, { withFileTypes: true })
  } catch {
    await fs.writeFile(path.join(OUT_DIR, 'catalog.json'), '[]\n', 'utf-8')
    return
  }

  const catalog = []

  // Collect both standalone books (books/<id>/book.json) and collection tomes (books/<col>/tomes/<id>/book.json)
  const bookSources = []
  for (const entry of bookEntries) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue
    if (!PUBLIC_BOOK_FOLDERS.has(entry.name)) continue
    const entryDir = path.join(BOOKS_DIR, entry.name)
    try {
      await fs.access(path.join(entryDir, 'book.json'))
      bookSources.push({ bookId: entry.name, bookDir: entryDir })
      continue
    } catch {
      // Not a standalone book — check if it's a collection with tomes/
    }
    try {
      const tomesDir = path.join(entryDir, 'tomes')
      const tomeEntries = await fs.readdir(tomesDir, { withFileTypes: true })
      for (const tome of tomeEntries) {
        if (!tome.isDirectory() || tome.name.startsWith('.')) continue
        bookSources.push({ bookId: tome.name, bookDir: path.join(tomesDir, tome.name) })
      }
    } catch {
      // Ignore non-book folders
    }
  }

  for (const { bookId, bookDir } of bookSources) {
    const metaPath = path.join(bookDir, 'book.json')

    let meta
    try {
      const raw = await fs.readFile(metaPath, 'utf-8')
      meta = JSON.parse(raw)
    } catch {
      continue
    }

    // Pages renders chapter bundles. Gamebooks have their own HTML/ZIP publisher.
    if (meta.format === 'interactive' || !meta.chapters?.length) continue

    const chaptersContent = {}
    let totalWords = 0
    for (const ch of meta.chapters || []) {
      try {
        const md = await fs.readFile(path.join(bookDir, ch.file), 'utf-8')
        chaptersContent[ch.id] = md
        totalWords += countWords(md)
      } catch {
        chaptersContent[ch.id] = ''
      }
    }

    const defaultLang = meta.language || 'pt-BR'
    const availableLanguages = [
      {
        code: defaultLang,
        label: defaultLang === 'pt-BR' ? 'Português' : defaultLang,
        isDefault: true,
      },
    ]

    const storyOutDir = path.join(OUT_DIR, bookId)
    await fs.mkdir(storyOutDir, { recursive: true })

    // Publish optional translations from books/<id>/translations/<code>/
    const translations = Array.isArray(meta.translations) ? meta.translations : []
    if (translations.length > 0) {
      const transOutDir = path.join(storyOutDir, 'translations')
      await fs.mkdir(transOutDir, { recursive: true })

      for (const tr of translations) {
        if (!tr?.code || tr.code === defaultLang) continue
        const trDir = path.join(bookDir, 'translations', tr.code)
        const trChapters = {}
        for (const ch of meta.chapters || []) {
          try {
            trChapters[ch.id] = await fs.readFile(path.join(trDir, ch.file), 'utf-8')
          } catch {
            trChapters[ch.id] = chaptersContent[ch.id] || ''
          }
        }
        await fs.writeFile(
          path.join(transOutDir, `${tr.code}.json`),
          JSON.stringify(
            {
              code: tr.code,
              label: tr.label || tr.code,
              title: tr.title,
              subtitle: tr.subtitle,
              description: tr.description,
              chapterTitles: tr.chapterTitles,
              chaptersContent: trChapters,
            },
            null,
            2,
          ),
          'utf-8',
        )
        availableLanguages.push({
          code: tr.code,
          label: tr.label || tr.code,
          isDefault: false,
        })
      }
    }

    let characters = []
    try {
      characters = JSON.parse(await fs.readFile(path.join(bookDir, 'characters.json'), 'utf-8'))
    } catch {
      characters = []
    }

    let tags = { categories: [], marks: [] }
    try {
      tags = JSON.parse(await fs.readFile(path.join(bookDir, 'tags.json'), 'utf-8'))
    } catch {
      tags = { categories: [], marks: [] }
    }

    let illustrations = []
    try {
      illustrations = JSON.parse(
        await fs.readFile(path.join(bookDir, 'illustrations.json'), 'utf-8'),
      )
    } catch {
      illustrations = []
    }

    await copyDirIfExists(path.join(bookDir, 'assets'), path.join(storyOutDir, 'assets'))

    let publishedAssets = []
    try {
      const assetFiles = await fs.readdir(path.join(storyOutDir, 'assets'))
      publishedAssets = assetFiles.map((name) => ({
        name,
        url: `./published/${encodeURIComponent(bookId)}/assets/${encodeURIComponent(name)}`,
      }))
    } catch {
      publishedAssets = []
    }

    await fs.writeFile(
      path.join(storyOutDir, 'story.json'),
      JSON.stringify(
        {
          meta,
          characters,
          tags,
          illustrations,
          chaptersContent,
          availableLanguages,
          assets: publishedAssets,
        },
        null,
        2,
      ),
      'utf-8',
    )

    const localizedMeta = {}
    for (const tr of translations) {
      if (!tr?.code) continue
      localizedMeta[tr.code] = {
        title: tr.title || meta.title,
        subtitle: tr.subtitle || meta.subtitle || '',
        description: tr.description || meta.description || '',
      }
    }

    catalog.push({
      id: meta.id || bookId,
      title: meta.title,
      subtitle: meta.subtitle || '',
      author: meta.author || '',
      description: meta.description || '',
      language: defaultLang,
      availableLanguages,
      localizedMeta,
      coverImage: meta.coverConfig?.imageName || null,
      chapterCount: (meta.chapters || []).length,
      totalWords,
      updatedAt: meta.updatedAt || new Date().toISOString(),
    })
  }

  await fs.writeFile(
    path.join(OUT_DIR, 'catalog.json'),
    JSON.stringify(catalog, null, 2),
    'utf-8',
  )
  console.log(`Published ${catalog.length} story(ies) to public/published/`)
}

await publishAll()
