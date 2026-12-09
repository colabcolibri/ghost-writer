import type { CoherenceIssue, NarrativeThread } from '@/types/book'

export type AuditPassId =
  | 'loose_threads'
  | 'continuity'
  | 'characters'
  | 'timeline'
  | 'voice'
  | 'collection'

export interface AuditPassDefinition {
  id: AuditPassId
  collectionOnly?: boolean
  titlePt: string
  titleEn: string
  descPt: string
  descEn: string
}

export const AUDIT_PASSES: AuditPassDefinition[] = [
  {
    id: 'loose_threads',
    titlePt: 'Fios & Pontas Soltas',
    titleEn: 'Threads & Loose Ends',
    descPt: 'Mapeia promessas plantadas, pistas esquecidas e arcos sem resolução.',
    descEn: 'Maps planted promises, forgotten clues, and unresolved story arcs.',
  },
  {
    id: 'continuity',
    titlePt: 'Continuidade & Cânone',
    titleEn: 'Continuity & Canon',
    descPt: 'Caça contradições factuais, objetos, lugares e regras do universo.',
    descEn: 'Catches factual contradictions across places, objects, and world rules.',
  },
  {
    id: 'characters',
    titlePt: 'Elenco & Comportamento',
    titleEn: 'Cast & Character Arcs',
    descPt: 'Confere fidelidade às fichas, motivações, falas e ausências longas.',
    descEn: 'Checks alignment with character sheets, motives, dialogue, and absences.',
  },
  {
    id: 'timeline',
    titlePt: 'Linha do Tempo & Ritmo',
    titleEn: 'Timeline & Pacing',
    descPt: 'Audita passagem de tempo, idades, ordem de eventos e quedas de ritmo.',
    descEn: 'Audits elapsed time, ages, event sequence, and pacing dips.',
  },
  {
    id: 'voice',
    titlePt: 'Tom Narrativo & Identidade',
    titleEn: 'Narrative Voice & Style',
    descPt: 'Compara os capítulos contra a voz e regras declaradas no livro.',
    descEn: 'Compares chapters against the book’s declared narrative voice and rules.',
  },
  {
    id: 'collection',
    collectionOnly: true,
    titlePt: 'Travessia entre Livros (Coleção)',
    titleEn: 'Cross-Book Continuity (Collection)',
    descPt: 'Compara este livro com os demais volumes da coleção e elenco compartilhado.',
    descEn: 'Cross-checks this book against every other book and shared cast in the collection.',
  },
]

export function getAuditPassLabel(passId: string, locale: 'pt-BR' | 'en'): string {
  if (passId === 'full') return locale === 'en' ? 'Full Audit' : 'Auditoria Completa'
  const found = AUDIT_PASSES.find((p) => p.id === passId)
  if (!found) return passId
  return locale === 'en' ? found.titleEn : found.titlePt
}

export function buildSpecificAuditPrompt(
  passId: AuditPassId,
  params: { bookId: string; title: string; collectionId?: string },
  locale: 'pt-BR' | 'en',
): string {
  const { bookId, title, collectionId } = params
  const isEn = locale === 'en'

  if (isEn) {
    const header = `Run a focused **${AUDIT_PASSES.find((p) => p.id === passId)?.titleEn}** audit on "${title}" (bookId: "${bookId}") using the Ghost Writer MCP tools.\nFirst, read the MCP resource \`gw://guide/auditing\` and strictly follow all Golden Rules (read-only on .md chapters, quote real textual evidence, never duplicate existing items, respect issues marked "intentional", ALWAYS pass \`auditPassId: "${passId}"\` in \`gw_upsert_thread\`, \`gw_upsert_canon_fact\`, and \`gw_report_coherence_issue\`, and call \`gw_record_audit_run\` with \`passId: "${passId}"\` at the end). Stay laser-focused on this single lens.\n\n`
    switch (passId) {
      case 'loose_threads':
        return `${header}1. Call gw_get_book_overview and gw_get_threads.\n2. Read chapters in order with gw_get_chapter.\n3. For every narrative promise, mystery, recurring motif, or Chekhov's gun:\n   - Record or update it via gw_upsert_thread (with exact beats: planted, developed, twist, resolved).\n   - For any promise planted and never paid off, call gw_report_coherence_issue with category="loose_thread".\n4. Summarize open vs. resolved threads at the end.`
      case 'continuity':
        return `${header}1. Call gw_get_book_overview and gw_get_threads (to review existing canon).\n2. Read chapters in order with gw_get_chapter.\n3. Extract concrete world/story facts into gw_upsert_canon_fact (with sourceChapterId).\n4. Flag every factual contradiction (locations, physical traits, objects, world rules) via gw_report_coherence_issue using category="continuity" or "world_rule" and exact conflicting chapterIds + quotes.\n5. Summarize only verified contradictions.`
      case 'characters':
        return `${header}1. Call gw_get_characters, gw_get_book_overview, and gw_get_threads.\n2. Read chapters with gw_get_chapter.\n3. Check every character against their profile (role, traits, visual style, motives):\n   - Report out-of-character behavior, sudden voice shifts, or unexplained long absences via gw_report_coherence_issue with category="character".\n   - Record major character arcs via gw_upsert_thread with kind="character_arc".\n4. Summarize character consistency findings.`
      case 'timeline':
        return `${header}1. Call gw_get_book_overview and gw_get_threads.\n2. Read chapters in sequence with gw_get_chapter.\n3. Track explicit and implicit time markers (days, seasons, travel times, ages, before/after).\n4. Report any chronological impossibility, age mismatch, or severe pacing drop via gw_report_coherence_issue with category="timeline" and exact chapterIds.\n5. Provide a brief chapter-by-chapter timeline check.`
      case 'voice':
        return `${header}1. Call gw_get_book_overview (read agentContext carefully: genre, voice, style constraints) and gw_get_tags.\n2. Read chapters with gw_get_chapter.\n3. Check strictly for narrative voice drift, register breaks, or passages that violate the author's declared tone.\n4. Report concrete passages via gw_report_coherence_issue with category="voice" and severity="warning" or "suggestion".\n5. Summarize voice consistency without rewriting the author's identity.`
      case 'collection':
        return `${header}1. Call gw_get_collection_overview (collectionId: "${collectionId || bookId}"), gw_get_collection_characters, and gw_get_threads.\n2. Use gw_search_collection and gw_get_chapter to cross-check facts, shared cast, and multi-book arcs between "${title}" and the other books in the collection.\n3. Save cross-book arcs via gw_upsert_thread with scope="collection" and shared facts via gw_upsert_canon_fact with scope="collection".\n4. Report any cross-book contradiction via gw_report_coherence_issue with scope="collection".`
    }
  }

  const header = `Faça uma auditoria focada de **${AUDIT_PASSES.find((p) => p.id === passId)?.titlePt}** em "${title}" (bookId: "${bookId}") usando as tools MCP do Ghost Writer.\nAntes de começar, leia o resource MCP \`gw://guide/auditing\` e siga rigorosamente as Regras de Ouro (não altere arquivos .md durante a auditoria, cite evidências reais do texto, não duplique alertas existentes, respeite itens marcados como "intentional", informe OBRIGATORIAMENTE \`auditPassId: "${passId}"\` em \`gw_upsert_thread\`, \`gw_upsert_canon_fact\` e \`gw_report_coherence_issue\`, e finalize chamando \`gw_record_audit_run\` com \`passId: "${passId}"\`). Mantenha foco cirúrgico apenas nesta lente.\n\n`
  switch (passId) {
    case 'loose_threads':
      return `${header}1. Consulte gw_get_book_overview e gw_get_threads.\n2. Leia os capítulos em ordem com gw_get_chapter.\n3. Para cada promessa narrativa, mistério, objeto recorrente ou arco:\n   - Registre ou atualize via gw_upsert_thread (com os beats: planted, developed, twist, resolved).\n   - Para toda ponta plantada e esquecida sem pagamento, registre em gw_report_coherence_issue com category="loose_thread".\n4. Ao final, entregue um resumo dos fios abertos vs. resolvidos.`
    case 'continuity':
      return `${header}1. Consulte gw_get_book_overview e gw_get_threads (para ver o cânone já estabelecido).\n2. Leia os capítulos em ordem com gw_get_chapter.\n3. Extraia fatos objetivos do universo/trama em gw_upsert_canon_fact (informando sourceChapterId).\n4. Aponte qualquer contradição factual (lugares, detalhes físicos, objetos, regras do mundo) via gw_report_coherence_issue com category="continuity" ou "world_rule", citando os chapterIds e trechos em conflito.\n5. Liste ao final apenas contradições verificadas.`
    case 'characters':
      return `${header}1. Consulte gw_get_characters, gw_get_book_overview e gw_get_threads.\n2. Leia os capítulos com gw_get_chapter.\n3. Compare cada personagem com sua ficha (papel, traços, motivações, estilo):\n   - Registre ações fora de personagem, mudanças bruscas de fala ou sumiços sem explicação via gw_report_coherence_issue com category="character".\n   - Registre os arcos principais via gw_upsert_thread com kind="character_arc".\n4. Entregue um diagnóstico objetivo do elenco.`
    case 'timeline':
      return `${header}1. Consulte gw_get_book_overview e gw_get_threads.\n2. Leia os capítulos em sequência com gw_get_chapter.\n3. Rastreie marcadores explícitos e implícitos de tempo (dias, noites, estações, deslocamentos, idades, ordem dos eventos).\n4. Reporte impossibilidades cronológicas, conflitos de idade ou quedas bruscas de ritmo via gw_report_coherence_issue com category="timeline" e os chapterIds exatos.\n5. Entregue um resumo cronológico por capítulo.`
    case 'voice':
      return `${header}1. Consulte gw_get_book_overview (leia o agentContext com atenção: gênero, voz narrativa e restrições) e gw_get_tags.\n2. Leia os capítulos com gw_get_chapter.\n3. Avalie estritamente desvios de voz narrativa, quebras de registro ou trechos que fogem do tom declarado pelo autor.\n4. Registre trechos concretos via gw_report_coherence_issue com category="voice" e severity="warning" ou "suggestion".\n5. Faça um resumo preservando a identidade do autor.`
    case 'collection':
      return `${header}1. Consulte gw_get_collection_overview (collectionId: "${collectionId || bookId}"), gw_get_collection_characters e gw_get_threads.\n2. Use gw_search_collection e gw_get_chapter para cruzar fatos, personagens compartilhados e fios entre "${title}" e os demais livros da coleção.\n3. Salve fios que atravessam livros via gw_upsert_thread com scope="collection" e fatos do universo via gw_upsert_canon_fact com scope="collection".\n4. Reporte contradições entre livros via gw_report_coherence_issue com scope="collection".`
  }
}

export function buildIssueWorkPrompt(
  issue: CoherenceIssue,
  params: { bookId: string; title: string },
  locale: 'pt-BR' | 'en',
): string {
  const { bookId, title } = params
  const locationsText =
    issue.locations.length > 0
      ? issue.locations
          .map((loc) =>
            loc.quote
              ? `- chapterId: "${loc.chapterId}" — "${loc.quote.replace(/^[“"]|[”"]$/g, '')}"`
              : `- chapterId: "${loc.chapterId}"`,
          )
          .join('\n')
      : '- (none specified)'

  if (locale === 'en') {
    return [
      `Let's work together on this specific coherence alert in "${title}" (bookId: "${bookId}") using the Ghost Writer MCP tools.`,
      ``,
      `**Alert (${issue.id}):** ${issue.title}`,
      `**Details:** ${issue.description}`,
      `**Locations:**`,
      locationsText,
      ``,
      `Follow this workflow strictly:`,
      `1. Read \`gw_get_book_overview\` (to honor my narrative voice and style) and read the cited chapters with \`gw_get_chapter\`.`,
      `2. **Do NOT edit any .md chapter yet.** Propose 2 to 3 distinct editorial options to resolve this (including leaving it intentional if it serves a sequel or mystery), explaining the narrative impact of each.`,
      `3. Wait for me to choose or blend an option.`,
      `4. Only after I approve: apply surgical edits via \`gw_replace_in_chapter\` and update this alert's status via \`gw_update_coherence_issue_status\` ("resolved" or "intentional").`,
    ].join('\n')
  }

  return [
    `Vamos trabalhar juntos neste alerta de coerência específico em "${title}" (bookId: "${bookId}") usando as tools MCP do Ghost Writer.`,
    ``,
    `**Alerta (${issue.id}):** ${issue.title}`,
    `**Detalhes:** ${issue.description}`,
    `**Trechos envolvidos:**`,
    locationsText,
    ``,
    `Siga este fluxo rigorosamente:`,
    `1. Leia \`gw_get_book_overview\` (para respeitar minha voz narrativa e estilo) e leia os capítulos citados com \`gw_get_chapter\`.`,
    `2. **NÃO edite nenhum capítulo .md ainda.** Me proponha de 2 a 3 caminhos editoriais distintos para resolver isso (incluindo deixar intencional se fizer sentido para a obra ou continuação), explicando o efeito narrativo de cada opção.`,
    `3. Aguarde eu escolher ou combinar uma ideia.`,
    `4. Só depois da minha aprovação: faça a edição cirúrgica via \`gw_replace_in_chapter\` e atualize o status deste alerta via \`gw_update_coherence_issue_status\` ("resolved" ou "intentional").`,
  ].join('\n')
}

export function buildThreadWorkPrompt(
  thread: NarrativeThread,
  params: { bookId: string; title: string },
  locale: 'pt-BR' | 'en',
): string {
  const { bookId, title } = params
  const beatsText =
    thread.beats.length > 0
      ? thread.beats
          .map((b) => `- [${b.kind}] chapterId: "${b.chapterId}" — ${b.summary}`)
          .join('\n')
      : '- (no beats yet)'

  if (locale === 'en') {
    return [
      `Let's work together on this narrative thread in "${title}" (bookId: "${bookId}") using the Ghost Writer MCP tools.`,
      ``,
      `**Thread (${thread.id}):** ${thread.title}`,
      `**Kind / Status:** ${thread.kind} / ${thread.status}`,
      thread.description ? `**Intent:** ${thread.description}` : '',
      `**Current beats:**`,
      beatsText,
      ``,
      `Follow this workflow strictly:`,
      `1. Read \`gw_get_book_overview\` (to preserve my voice) and read the relevant chapters via \`gw_get_chapter\`.`,
      `2. **Do NOT edit any .md chapter yet.** Propose 2 to 3 concrete creative ways to develop, deepen, or resolve this thread in harmony with the manuscript.`,
      `3. Wait for me to pick or refine a direction.`,
      `4. Only after I approve: apply surgical edits via \`gw_replace_in_chapter\` and update this thread via \`gw_upsert_thread\`.`,
    ]
      .filter(Boolean)
      .join('\n')
  }

  return [
    `Vamos trabalhar juntos neste fio narrativo em "${title}" (bookId: "${bookId}") usando as tools MCP do Ghost Writer.`,
    ``,
    `**Fio (${thread.id}):** ${thread.title}`,
    `**Tipo / Status:** ${thread.kind} / ${thread.status}`,
    thread.description ? `**Intenção:** ${thread.description}` : '',
    `**Pontos atuais (beats):**`,
    beatsText,
    ``,
    `Siga este fluxo rigorosamente:`,
    `1. Leia \`gw_get_book_overview\` (para preservar minha voz narrativa) e leia os capítulos relevantes com \`gw_get_chapter\`.`,
    `2. **NÃO edite nenhum capítulo .md ainda.** Me proponha de 2 a 3 caminhos criativos concretos para desenvolver, aprofundar ou amarrar este fio em harmonia com o manuscrito.`,
    `3. Aguarde eu escolher ou ajustar a direção.`,
    `4. Só depois da minha aprovação: faça a edição cirúrgica via \`gw_replace_in_chapter\` e atualize o fio via \`gw_upsert_thread\`.`,
  ]
    .filter(Boolean)
    .join('\n')
}
