import fs from 'node:fs/promises'
import path from 'node:path'
import { compile } from '../../narrative/compiler.ts'
import { sections } from '../../narrative/authoring.ts'
import { readNarrative } from './narrative.ts'

export async function assertNarrative(dir: string) {
  const meta: {
    title?: string
    author?: string
    format?: string
    pageTemplate?: import('../../src/types/book.ts').PageTemplateId
    layoutConfig?: import('../../src/types/book.ts').BookLayoutConfig
  } = JSON.parse(await fs.readFile(path.join(dir, 'book.json'), 'utf8'))
  if (meta.format === 'linear')
    throw Error('Crie uma adaptação na biblioteca para escrever um livro-jogo.')
  return meta
}

export async function passageStats(dir: string, count: (text: string) => number) {
  const { source } = await readNarrative(dir)
  const file = await fs.stat(path.join(dir, 'narrative.ghost')).catch(() => null)
  const text = source
    .split(/\r?\n/)
    .filter((line) => !/^\s*(::|@|[+*] )/.test(line))
    .join('\n')
  return {
    passageCount: sections(source).length,
    totalWords: count(text),
    modified: file?.mtime.toISOString(),
  }
}

// Copy saved text only. Never interpret manuscript lines as game instructions.
export function adaptChapters(chapters: { title: string; content: string }[]) {
  if (!chapters.length) throw Error('Livro sem capítulos para adaptar.')
  const source = chapters
    .map(({ title, content }, i) => {
      const heading = title.replace(/[\r\n|]/g, ' ').trim() || 'Capítulo ' + (i + 1)
      const text = content.replace(/\r\n?/g, '\n').replace(/^([ \t]*)(?=@|::|[+*] )/gm, '$1\\')
      return (
        ':: cap_' +
        (i + 1) +
        ' | ' +
        heading +
        '\n' +
        text +
        '\n' +
        (i + 1 === chapters.length ? '@finish' : '+ Continuar -> cap_' + (i + 2))
      )
    })
    .join('\n\n')
  compile(source)
  return source
}
