import { readingStory } from '../../narrative/footnotes.ts'
import { resolveBookLayout, printFamilies } from '../../src/lib/editorial/layout.ts'
import { printTemplate, printBodyInsetMm } from '../../src/lib/editorial/page-model.ts'
import type { BookLayoutConfig, PageTemplateId } from '../../src/types/book.ts'
import { embedMedia } from './narrative-media.ts'
import { escape, printBook } from './narrative-print.ts'
import { stripTypeScriptTypes } from 'node:module'
import { readFile } from 'node:fs/promises'
import { compile } from '../../narrative/compiler.ts'
import { chapterRevision } from './chapter-revision.ts'
export async function publish(
  source: string,
  title: string,
  print = false,
  dir?: string,
  config?: BookLayoutConfig,
  pageTemplate?: PageTemplateId,
) {
  const story = compile(source)
  const head = `<!doctype html><html lang="${story.lang ?? 'pt-BR'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(title)}</title>`
  if (print) {
    const layout = resolveBookLayout(config)
    const { margin, widthMm, heightMm } = printTemplate(pageTemplate)
    const printStyles = `<style>
    body{margin:auto;max-width:38rem;padding:6vh 6vw;color:#1c1917;font:${layout.fontSize}px/${layout.lineHeight} "${printFamilies[layout.fontFamily]}",Georgia,serif}
    body>article{white-space:pre-wrap;overflow-wrap:anywhere}
    h2{break-after:avoid;text-align:center;margin:1em 0 .4em}
    section p{margin:0;orphans:2;widows:2;text-align:${layout.textAlign};overflow-wrap:anywhere}
    section p{text-indent:${layout.firstLineIndent}px}
    section p:first-of-type{text-indent:${layout.editorialRules.noIndentAfterHeading ? 0 : layout.firstLineIndent}px}
    section p+p{margin-top:${layout.paragraphGap}px}
    @page{size:${widthMm}mm ${heightMm}mm;margin:${printBodyInsetMm}mm ${margin}mm}
    @media print{body{padding:0}button{display:none}}
    </style>`
    return head + printStyles + printBook(story, title) + '</html>'
  }
  // Only trusted package files become executable. The manuscript is serialized data.
  const modules = await Promise.all(
    ['../src/lib/editorial/markdown', 'prose', 'prose-dom', 'runtime', 'icons', 'reader'].map(
      async (name) => {
        const ts = await readFile(
          new URL('../../narrative/' + name + '.ts', import.meta.url),
          'utf8',
        )
        return stripTypeScriptTypes(ts.replace(/^import\s+[^'"]+?from\s+['"][^'"]+['"];?/gm, ''))
      },
    ),
  )
  const data = JSON.stringify([
    { ...readingStory(story), expectations: [], goals: [], scenarios: [], plot: [] },
    chapterRevision(title + '\0' + source),
    title,
    await embedMedia(story, dir),
  ]).replaceAll('<', '\\u003c')
  return (
    head +
    '<style>' +
    (await readFile(new URL('../../narrative/reader.css', import.meta.url), 'utf8')) +
    (await readFile(new URL('../../narrative/prose.css', import.meta.url), 'utf8')) +
    '</style>' +
    '<div id="art" aria-hidden="true"></div><main></main><dialog aria-labelledby="panel-heading"></dialog><script type="module">' +
    modules.join('\n') +
    '\nread(...' +
    data +
    ')</script></html>'
  )
}
