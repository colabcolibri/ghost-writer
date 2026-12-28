import { FilesystemSkillStore, withWriteLock } from '@ghost/engine'
import path from 'node:path'
import fs from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { chapterRevision } from './chapter-revision.ts'

const builtinDir = path.resolve(import.meta.dirname, '../../skills')
const customDir = (root: string) => path.join(root, '.skills')
export const skillStore = (root: string) =>
  new FilesystemSkillStore({ builtinDir, customDir: customDir(root) })
const builtin = new FilesystemSkillStore({ builtinDir })
const line = z
  .string()
  .trim()
  .min(1)
  .max(400)
  .regex(/^[^\n\r]+$/)
const edit = z
  .object({
    action: z.enum(['save', 'reset']),
    id: z.string().min(1).optional(),
    version: z.string().length(64).optional(),
    name: line.optional(),
    description: line.optional(),
    body: z.string().trim().min(1).max(16000).optional(),
  })
  .strict()
type Skill = Awaited<ReturnType<FilesystemSkillStore['listSkills']>>[number]
const version = (s: Skill) =>
  chapterRevision(JSON.stringify([s.id, s.slug, s.name, s.description, s.body, s.origin]))
export async function skillDetails(root: string) {
  const [defaults, skills] = await Promise.all([builtin.listSkills(), skillStore(root).listSkills()])
  return skills.map((s) => ({
    id: s.id,
    slug: s.slug,
    name: s.name,
    description: s.description,
    body: s.body ?? '',
    custom: s.origin === 'custom',
    builtin: defaults.some((d) => d.id === s.id),
    version: version(s),
  }))
}
export async function editSkill(root: string, raw: unknown) {
  const change = edit.parse(raw)
  return withWriteLock('skills:' + root, async () => {
    const all = await skillStore(root).listSkills()
    const prev = all.find((s) => s.id === change.id)
    if (change.id && (!prev || change.version !== version(prev)))
      throw Error('Skill changed. Reopen before editing.')
    const dir = customDir(root)
    await fs.mkdir(dir, { recursive: true })
    if (!(await fs.lstat(dir)).isDirectory()) throw Error('Invalid skill directory')
    const slug = prev?.slug ?? 'custom-' + randomUUID()
    if (!/^[a-z0-9-]+$/.test(slug) || all.some((s) => s.id !== prev?.id && s.slug === slug))
      throw Error('Invalid skill name')
    const destination = path.join(dir, slug)
    const file = path.join(destination, 'SKILL.md')
    if (prev?.origin === 'custom' && prev.sourcePath !== file) throw Error('Unexpected skill location')
    if (change.action === 'reset') {
      if (prev?.origin !== 'custom') throw Error('Not customized')
      await fs.rename(destination, path.join(dir, '.previous-' + randomUUID()))
    } else {
      const data = edit.required({ name: true, description: true, body: true }).parse(raw)
      const staging = await fs.mkdtemp(path.join(dir, '.stage-'))
      try {
        const staged = await new FilesystemSkillStore({ customDir: staging }).saveCustomSkill({
          id: prev?.id ?? slug,
          slug,
          name: data.name,
          description: data.description,
          body: data.body,
          category: prev?.category,
          scope: prev?.scope,
          area: prev?.area,
          allowedTools: prev?.allowedTools,
        })
        if (staged.id !== (prev?.id ?? slug)) throw Error('Invalid skill metadata')
        if (prev?.origin !== 'custom') {
          await fs.rename(path.join(staging, slug), destination)
          return skillDetails(root)
        }
        if (!(await fs.lstat(destination)).isDirectory()) throw Error('Invalid skill location')
        await fs.rename(path.join(staging, slug, 'SKILL.md'), file)
      } finally {
        await fs.rm(staging, { recursive: true, force: true })
      }
    }
    return skillDetails(root)
  })
}
