import { proseBlocks, proseImageName } from '../../narrative/prose.ts'
import { readFile, realpath } from 'node:fs/promises'
import path from 'node:path'
import type { Story } from '../../narrative/runtime.ts'

export async function embedMedia(story: Story, dir?: string, inlineOnly = false) {
  const media: Record<string, string> = {}
  const names = new Set(
    inlineOnly ? [] : [story.art, story.audio, ...story.scenes.map((s) => s.art)],
  )
  for (const scene of story.scenes) {
    const texts = [
      scene.blocks.map((b) => b.text).join('\n'),
      ...scene.choices.flatMap((c) => (c.note ? [c.note] : [])),
    ]
    for (const text of texts) {
      for (const block of proseBlocks(text)) {
        if (block.type !== 'image' && block.type !== 'image-beside') continue
        const name = proseImageName(block.image.rawSrc)
        if (!name) throw Error('Use uma imagem local em assets/ no livro-jogo.')
        names.add(name)
      }
    }
  }
  for (const name of names) {
    if (!name) continue
    if (name === '@bilheteria') {
      const data = await readFile(new URL('../../narrative/art/bilheteria.png', import.meta.url))
      media[name] = 'data:image/png;base64,' + data.toString('base64')
      continue
    }
    if (!dir) throw Error('Acervo indisponível')
    const root = await realpath(dir)
    const file = await realpath(path.join(root, 'assets', name))
    if (!file.startsWith(path.join(root, 'assets') + path.sep))
      throw Error('Arquivo fora do acervo')
    const data = await readFile(file)
    const mime = new Map([
      ['.png', 'image/png'],
      ['.jpg', 'image/jpeg'],
      ['.jpeg', 'image/jpeg'],
      ['.webp', 'image/webp'],
      ['.mp3', 'audio/mpeg'],
      ['.ogg', 'audio/ogg'],
    ]).get(path.extname(name).toLowerCase())
    if (!mime) throw Error('Formato inválido')
    media[name] = 'data:' + mime + ';base64,' + data.toString('base64')
  }
  return media
}
