import type { BookHistoryEntry } from '@/lib/book-repository'

export type HistoryActionKind = 'edit' | 'audit' | 'meta' | 'manual' | 'restore' | 'system'

export interface DescribedHistoryEntry {
  entry: BookHistoryEntry
  isMcp: boolean
  kind: HistoryActionKind
  title: string
  detail: string
  categoryKey: 'edits' | 'threads' | 'issues' | 'canon' | 'other'
}

export interface HistorySessionItem {
  type: 'session'
  id: string
  isHead: boolean
  title: string
  summary: string
  date: string
  entries: DescribedHistoryEntry[]
  newestEntry: BookHistoryEntry
  oldestEntry: BookHistoryEntry
  beforeSessionEntry: BookHistoryEntry | null
}

export interface HistorySingleItem {
  type: 'single'
  id: string
  isHead: boolean
  described: DescribedHistoryEntry
  index: number
}

export type HistoryTimelineItem = HistorySessionItem | HistorySingleItem

const SESSION_GAP_MS = 5 * 60 * 1000 // 5 minutes between consecutive AI actions

function cleanChapterSlug(raw: string): string {
  return raw
    .replace(/\.md$/i, '')
    .replace(/^\d+-/, '')
    .replace(/-/g, ' ')
    .trim()
}

export function describeHistoryEntry(
  entry: BookHistoryEntry,
  isEn: boolean,
): DescribedHistoryEntry {
  const msg = entry.message.trim()

  if (msg.startsWith('[mcp]')) {
    const body = msg.slice('[mcp]'.length).trim()
    const colonIdx = body.indexOf(':')
    const tool = (colonIdx >= 0 ? body.slice(0, colonIdx) : body).trim()
    const detailRaw = (colonIdx >= 0 ? body.slice(colonIdx + 1) : '').trim()

    if (tool === 'replace_in_chapter' || tool === 'chapter.replace') {
      return {
        entry,
        isMcp: true,
        kind: 'edit',
        title: isEn ? 'Edited passage' : 'Editou trecho',
        detail: cleanChapterSlug(detailRaw),
        categoryKey: 'edits',
      }
    }
    if (tool === 'save_chapter' || tool === 'chapter.save') {
      return {
        entry,
        isMcp: true,
        kind: 'edit',
        title: isEn ? 'Saved chapter' : 'Salvou capítulo',
        detail: cleanChapterSlug(detailRaw),
        categoryKey: 'edits',
      }
    }
    if (tool === 'delete_chapter' || tool === 'chapter.delete') {
      return {
        entry,
        isMcp: true,
        kind: 'edit',
        title: isEn ? 'Deleted chapter' : 'Removeu capítulo',
        detail: cleanChapterSlug(detailRaw),
        categoryKey: 'edits',
      }
    }
    if (tool === 'upsert_thread' || tool === 'delete_thread' || tool.startsWith('thread.')) {
      const isDel = tool === 'delete_thread' || tool.endsWith('.delete')
      return {
        entry,
        isMcp: true,
        kind: 'audit',
        title: isDel
          ? isEn
            ? 'Removed thread'
            : 'Removeu fio'
          : isEn
            ? 'Updated thread'
            : 'Mapeou fio',
        detail: detailRaw,
        categoryKey: 'threads',
      }
    }
    if (
      tool === 'report_coherence_issue' ||
      tool === 'update_coherence_issue_status' ||
      tool.startsWith('issue.')
    ) {
      return {
        entry,
        isMcp: true,
        kind: 'audit',
        title:
          tool === 'update_coherence_issue_status' || tool.endsWith('.update_status')
            ? isEn
              ? 'Updated alert'
              : 'Atualizou alerta'
            : isEn
              ? 'Logged alert'
              : 'Registrou alerta',
        detail: detailRaw,
        categoryKey: 'issues',
      }
    }
    if (tool === 'upsert_canon_fact' || tool === 'delete_canon_fact' || tool.startsWith('canon.')) {
      return {
        entry,
        isMcp: true,
        kind: 'audit',
        title: isEn ? 'Updated canon' : 'Registrou fato',
        detail: detailRaw,
        categoryKey: 'canon',
      }
    }
    if (tool.includes('character') || tool.includes('concept')) {
      return {
        entry,
        isMcp: true,
        kind: 'meta',
        title: tool.includes('concept')
          ? isEn
            ? 'Updated concepts'
            : 'Atualizou conceitos'
          : isEn
            ? 'Updated cast'
            : 'Atualizou elenco',
        detail: detailRaw,
        categoryKey: 'other',
      }
    }
    if (tool.includes('mark') || tool.includes('tag')) {
      return {
        entry,
        isMcp: true,
        kind: 'meta',
        title: isEn ? 'Updated notes' : 'Atualizou notas',
        detail: detailRaw,
        categoryKey: 'other',
      }
    }
    return {
      entry,
      isMcp: true,
      kind: 'meta',
      title: isEn ? 'AI update' : 'Atualização IA',
      detail: detailRaw || tool.replace(/_/g, ' '),
      categoryKey: 'other',
    }
  }

  if (msg.startsWith('restore:')) {
    const rest = msg.slice('restore:'.length).trim()
    const [targetPart, refPart] = rest.split('->').map((s) => s.trim())
    const isFull = targetPart === 'full book'
    return {
      entry,
      isMcp: false,
      kind: 'restore',
      title: isFull
        ? isEn
          ? 'Restored full book'
          : 'Restaurou o livro inteiro'
        : isEn
          ? 'Restored file'
          : 'Restaurou arquivo',
      detail: refPart
        ? isFull
          ? isEn
            ? `From #${refPart}`
            : `A partir da versão #${refPart}`
          : `${targetPart} ← #${refPart}`
        : rest,
      categoryKey: 'other',
    }
  }
  if (msg.startsWith('safety:')) {
    const rest = msg.slice('safety:'.length).trim()
    const refMatch = rest.match(/restoring\s+([a-zA-Z0-9_-]+)/i)
    return {
      entry,
      isMcp: false,
      kind: 'system',
      title: isEn ? 'Auto backup before restore' : 'Backup antes da restauração',
      detail: refMatch?.[1]
        ? isEn
          ? `Saved state before reverting to #${refMatch[1]}`
          : `Estado salvo antes de voltar para #${refMatch[1]}`
        : '',
      categoryKey: 'other',
    }
  }
  if (msg.startsWith('init:')) {
    return {
      entry,
      isMcp: false,
      kind: 'system',
      title: isEn ? 'Initial snapshot' : 'Versão inicial',
      detail: '',
      categoryKey: 'other',
    }
  }
  if (msg.startsWith('migrate:')) {
    return {
      entry,
      isMcp: false,
      kind: 'system',
      title: isEn ? 'Collection structure' : 'Estrutura da coleção',
      detail: msg.slice('migrate:'.length).trim(),
      categoryKey: 'other',
    }
  }

  return {
    entry,
    isMcp: false,
    kind: 'manual',
    title: msg,
    detail: '',
    categoryKey: 'other',
  }
}

function summarizeSession(items: DescribedHistoryEntry[], isEn: boolean): {
  title: string
  summary: string
} {
  let edits = 0
  let threads = 0
  let issues = 0
  let canon = 0
  let other = 0

  for (const item of items) {
    if (item.categoryKey === 'edits') edits += 1
    else if (item.categoryKey === 'threads') threads += 1
    else if (item.categoryKey === 'issues') issues += 1
    else if (item.categoryKey === 'canon') canon += 1
    else other += 1
  }

  const parts: string[] = []
  if (edits > 0) parts.push(isEn ? `${edits} edit${edits > 1 ? 's' : ''}` : `${edits} ${edits > 1 ? 'edições' : 'edição'}`)
  if (threads > 0) parts.push(isEn ? `${threads} thread${threads > 1 ? 's' : ''}` : `${threads} ${threads > 1 ? 'fios' : 'fio'}`)
  if (issues > 0) parts.push(isEn ? `${issues} alert${issues > 1 ? 's' : ''}` : `${issues} ${issues > 1 ? 'alertas' : 'alerta'}`)
  if (canon > 0) parts.push(isEn ? `${canon} canon` : `${canon} ${canon > 1 ? 'fatos' : 'fato'}`)
  if (other > 0) parts.push(isEn ? `${other} update${other > 1 ? 's' : ''}` : `${other} ${other > 1 ? 'ajustes' : 'ajuste'}`)

  const isPureAudit = edits === 0 && (threads > 0 || issues > 0 || canon > 0)
  const title =
    edits > 0
      ? isEn
        ? 'AI Editing Session'
        : 'Sessão de edição IA'
      : isPureAudit
        ? isEn
          ? 'AI Audit Session'
          : 'Auditoria IA'
        : isEn
          ? 'AI Session'
          : 'Sessão IA'

  return {
    title,
    summary: parts.join(' · '),
  }
}

export function buildHistoryTimeline(
  entries: BookHistoryEntry[],
  isEn: boolean,
): HistoryTimelineItem[] {
  const described = entries.map((e) => describeHistoryEntry(e, isEn))
  const items: HistoryTimelineItem[] = []
  let i = 0

  while (i < described.length) {
    const current = described[i]
    if (!current.isMcp) {
      items.push({
        type: 'single',
        id: current.entry.hash,
        isHead: i === 0,
        described: current,
        index: i,
      })
      i += 1
      continue
    }

    // Group consecutive [mcp] commits within SESSION_GAP_MS of each other
    const group: DescribedHistoryEntry[] = [current]
    let j = i + 1
    while (j < described.length && described[j].isMcp) {
      const prevTime = new Date(described[j - 1].entry.date).getTime()
      const nextTime = new Date(described[j].entry.date).getTime()
      if (Number.isFinite(prevTime) && Number.isFinite(nextTime) && Math.abs(prevTime - nextTime) <= SESSION_GAP_MS) {
        group.push(described[j])
        j += 1
      } else {
        break
      }
    }

    if (group.length >= 2) {
      const { title, summary } = summarizeSession(group, isEn)
      items.push({
        type: 'session',
        id: `session:${group[0].entry.hash}`,
        isHead: i === 0,
        title,
        summary,
        date: group[0].entry.date,
        entries: group,
        newestEntry: group[0].entry,
        oldestEntry: group[group.length - 1].entry,
        beforeSessionEntry: entries[j] ?? null,
      })
      i = j
    } else {
      items.push({
        type: 'single',
        id: current.entry.hash,
        isHead: i === 0,
        described: current,
        index: i,
      })
      i += 1
    }
  }

  return items
}

export function formatFriendlyFileLabel(filePath: string, isEn: boolean): {
  label: string
  sublabel: string
} {
  const normalized = filePath.replace(/^tomes\/[^/]+\//, '')
  if (normalized === 'threads.json') {
    return {
      label: isEn ? 'Threads & Coherence' : 'Fios & Coerência',
      sublabel: normalized,
    }
  }
  if (normalized === 'characters.json') {
    return {
      label: isEn ? 'Characters' : 'Personagens',
      sublabel: normalized,
    }
  }
  if (normalized === 'tags.json') {
    return {
      label: isEn ? 'Notes & Marks' : 'Notas & Marcações',
      sublabel: normalized,
    }
  }
  if (normalized === 'book.json') {
    return {
      label: isEn ? 'Book structure' : 'Estrutura do livro',
      sublabel: normalized,
    }
  }
  if (normalized === 'illustrations.json') {
    return {
      label: isEn ? 'Illustration plan' : 'Plano de ilustrações',
      sublabel: normalized,
    }
  }
  if (normalized.startsWith('chapters/')) {
    const file = normalized.slice('chapters/'.length)
    return {
      label: cleanChapterSlug(file),
      sublabel: file,
    }
  }
  const parts = filePath.split('/')
  const name = parts[parts.length - 1]
  const dir = parts.slice(0, -1).join('/')
  return { label: name, sublabel: dir }
}
