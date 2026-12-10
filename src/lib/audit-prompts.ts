import type { BookKind, CoherenceIssue, NarrativeThread } from '@/types/book'

export type AuditPassId =
  | 'loose_threads'
  | 'continuity'
  | 'characters'
  | 'timeline'
  | 'voice'
  | 'collection'
  | 'prose_flow'
  | 'redundancy_conciseness'
  | 'clarity_rhythm'
  | 'style_grammar'

export interface AuditPassDefinition {
  id: AuditPassId
  collectionOnly?: boolean
  titlePt: string
  titleEn: string
  descPt: string
  descEn: string
}

export const FICTION_AUDIT_PASSES: AuditPassDefinition[] = [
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

export const NONFICTION_AUDIT_PASSES: AuditPassDefinition[] = [
  {
    id: 'loose_threads',
    titlePt: 'Tese, Argumentos & Pontas Soltas',
    titleEn: 'Thesis, Arguments & Open Loops',
    descPt: 'Verifica se promessas conceituais e argumentos abertos recebem fechamento claro.',
    descEn: 'Checks whether conceptual promises and open arguments reach clear closure.',
  },
  {
    id: 'continuity',
    titlePt: 'Rigor Conceitual & Terminologia',
    titleEn: 'Conceptual Rigor & Terminology',
    descPt: 'Caça termos conflitantes, definições contraditórias e conceitos usados antes de serem explicados.',
    descEn: 'Catches conflicting terms, contradictory definitions, and concepts used before introduction.',
  },
  {
    id: 'characters',
    titlePt: 'Casos, Práticas & Aplicabilidade',
    titleEn: 'Cases, Practices & Applicability',
    descPt: 'Avalia equilíbrio entre teoria, estudos de caso e ferramentas práticas por capítulo.',
    descEn: 'Audits balance between theory, case studies, and practical exercises per chapter.',
  },
  {
    id: 'timeline',
    titlePt: 'Progressão Lógica & Densidade Didática',
    titleEn: 'Logical Progression & Didactic Pacing',
    descPt: 'Audita ordem dos pré-requisitos, sobrecarga de conceitos e capítulos densos sem respiro.',
    descEn: 'Audits prerequisite ordering, concept overload, and dense chapters lacking breathing room.',
  },
  {
    id: 'voice',
    titlePt: 'Voz Editorial & Clareza',
    titleEn: 'Editorial Voice & Clarity',
    descPt: 'Avalia clareza, jargões sem explicação e aderência ao tom definido pelo autor.',
    descEn: 'Checks clarity, unexplained jargon, and adherence to the author’s declared tone.',
  },
  {
    id: 'collection',
    collectionOnly: true,
    titlePt: 'Coerência entre Volumes (Coleção)',
    titleEn: 'Cross-Book Consistency (Collection)',
    descPt: 'Compara definições, conceitos e práticas entre este volume e os demais da coleção.',
    descEn: 'Cross-checks definitions, concepts, and practices across every volume in the collection.',
  },
]

export const WRITING_REVIEW_PASSES: AuditPassDefinition[] = [
  {
    id: 'prose_flow',
    titlePt: 'Continuidade de Prosa & Saltos Lógicos',
    titleEn: 'Prose Continuity & Logical Jumps',
    descPt: 'Detecta saltos lógicos entre parágrafos/seções e sugere pontes naturais sem engessar o texto.',
    descEn: 'Catches logical jumps between paragraphs/sections and suggests natural bridges.',
  },
  {
    id: 'redundancy_conciseness',
    titlePt: 'Redundância & Enxugamento',
    titleEn: 'Redundancy & Conciseness',
    descPt: 'Aponta ideias repetidas, rodeios e trechos sobrepostos para cortar ou fundir.',
    descEn: 'Flags repeated ideas, filler prose, and overlapping sections to trim or merge.',
  },
  {
    id: 'clarity_rhythm',
    titlePt: 'Clareza, Ritmo & Fluidez',
    titleEn: 'Clarity, Rhythm & Readability',
    descPt: 'Localiza parágrafos-muralha, frases labirínticas e quebras de ritmo de leitura.',
    descEn: 'Spots dense walls of text, convoluted sentences, and reading rhythm breaks.',
  },
  {
    id: 'style_grammar',
    titlePt: 'Copidesque, Ortografia & Padrão',
    titleEn: 'Copy-Editing & Grammar',
    descPt: 'Caça desvios de ortografia, pontuação, crase, concordância e termos inconsistentes.',
    descEn: 'Catches typos, punctuation slips, agreement errors, and inconsistent styling.',
  },
]

export const AUDIT_PASSES = FICTION_AUDIT_PASSES

export function getAuditPasses(bookKind: BookKind = 'fiction'): AuditPassDefinition[] {
  return bookKind === 'nonfiction' ? NONFICTION_AUDIT_PASSES : FICTION_AUDIT_PASSES
}

export function getAuditPassLabel(
  passId: string,
  locale: 'pt-BR' | 'en',
  bookKind: BookKind = 'fiction',
): string {
  if (passId === 'full') return locale === 'en' ? 'Full Audit' : 'Auditoria Completa'
  if (passId === 'writing_full') {
    return locale === 'en' ? 'Full Writing Review' : 'Revisão Completa de Escrita'
  }
  const passes = getAuditPasses(bookKind)
  const found =
    passes.find((p) => p.id === passId) ||
    WRITING_REVIEW_PASSES.find((p) => p.id === passId) ||
    FICTION_AUDIT_PASSES.find((p) => p.id === passId)
  if (!found) return passId
  return locale === 'en' ? found.titleEn : found.titlePt
}

export function buildWritingReviewPrompt(
  params: { bookId: string; title: string; bookKind?: BookKind },
  locale: 'pt-BR' | 'en',
): string {
  const { bookId, title, bookKind = 'fiction' } = params
  if (locale === 'en') {
    return [
      `Act as Lead Ghost-Writer Editor and run a **Full Writing Review** on "${title}" (bookId: "${bookId}", type: ${bookKind}) using the Ghost Writer MCP tools.`,
      `First, read \`gw://guide/writing-review\`, \`gw_get_book_overview\` (including \`agentContext\`), and \`gw_get_threads\`.`,
      ``,
      `Orchestrate the 4 specialist writing reviewers **in parallel using \`gw_mutate_subtask (action: "spawn")\`** (passing \`bookId\`, \`threadId\`, and instructing each subagent to read \`gw://guide/writing-review\` and inspect chapters with \`gw_get_chapter\`):`,
      `1. **Prose Continuity & Logical Jumps (\`prose_flow\`)**`,
      `2. **Redundancy & Conciseness (\`redundancy_conciseness\`)**`,
      `3. **Clarity, Rhythm & Readability (\`clarity_rhythm\`)**`,
      `4. **Copy-Editing & Grammar (\`style_grammar\`)**`,
      ``,
      `Keep .md files read-only by default (report exact quotes + concrete \`suggestion\` via \`gw_mutate_thread (target: "issue", action: "upsert")\`), then finalize with \`gw_mutate_thread (target: "audit_run")\` (\`passId: "writing_full"\`) and present a prioritized editorial action plan.`,
    ].join('\n')
  }

  return [
    `Atue como **Editor-Chefe & Revisor Ghost Writer** e execute uma **Revisão Completa de Escrita** em "${title}" (bookId: "${bookId}", tipo: ${bookKind === 'nonfiction' ? 'não-ficção' : 'ficção'}) usando as tools MCP do Ghost Writer.`,
    `Antes de começar, leia \`gw://guide/writing-review\`, \`gw_get_book_overview\` (incluindo \`agentContext\`) e \`gw_get_threads\`.`,
    ``,
    `Dispare os **4 revisores especialistas em paralelo via \`gw_mutate_subtask (action: "spawn")\`** (passando \`bookId\`, \`threadId\` e instruindo cada subagente a seguir \`gw://guide/writing-review\` e ler os capítulos com \`gw_get_chapter\`):`,
    `1. **Revisor de Continuidade & Saltos Lógicos (\`prose_flow\`)** — caça transições bruscas e saltos lógicos entre parágrafos/seções, sugerindo pontes naturais.`,
    `2. **Revisor de Redundância & Enxugamento (\`redundancy_conciseness\`)** — caça repetições internas e entre capítulos (em Não-Ficção, use \`gw_vector_analysis\`).`,
    `3. **Revisor de Clareza, Ritmo & Fluidez (\`clarity_rhythm\`)** — caça blocos densos sem respiro e frases labirínticas.`,
    `4. **Revisor de Copidesque & Ortografia (\`style_grammar\`)** — caça erros de ortografia, pontuação, crase e concordância mantendo a voz do autor.`,
    ``,
    `Não edite os arquivos \`.md\` sem aprovação (registre achados com \`quote\` exata e \`suggestion\` concreta em \`gw_mutate_thread (target: "issue", action: "upsert")\`), finalize com \`gw_mutate_thread (target: "audit_run")\` (\`passId: "writing_full"\`) e entregue o plano priorizado.`,
  ].join('\n')
}

export function buildFullAuditPrompt(
  params: { bookId: string; title: string; collectionId?: string; bookKind?: BookKind },
  locale: 'pt-BR' | 'en',
): string {
  const { bookId, title, collectionId, bookKind = 'fiction' } = params
  const isNonFiction = bookKind === 'nonfiction'

  if (locale === 'en') {
    if (isNonFiction) {
      return [
        `Run a **Full Non-Fiction Editorial Audit & Cleanup** on "${title}" (bookId: "${bookId}") using the Ghost Writer MCP tools.`,
        `First, read \`gw://guide/auditing\` and strictly follow all Golden Rules (NEVER edit .md chapters during audit, ALWAYS include a concrete \`suggestion\` in EVERY \`gw_mutate_thread (target: "issue", action: "upsert")\`, pass \`auditPassId: "full"\`, and finish with \`gw_mutate_thread (target: "audit_run")\` using \`passId: "full"\` and a prioritized \`summary\`).`,
        ``,
        `1. **Inspect current state:** Call \`gw_get_book_overview\`, \`gw_get_characters\`, \`gw_get_illustrations\`, and \`gw_get_threads\`${collectionId ? ` (and \`gw_get_collection_overview\` for "${collectionId}")` : ''}.`,
        `2. **Clean up & structure Non-Fiction Entities (\`characters.json\`):**`,
        `   - Check every existing item: classify frameworks as \`entityKind: "concept"\`, tools/exercises as \`"practice"\`, and recurring pedagogical scenarios (NEVER disposable person first-names from brief examples) as \`"case_study"\` via \`gw_mutate_entity (target: "character", action: "upsert")\`, filling \`definition\`, \`applicationSteps\`, \`commonPitfalls\`, \`introducedInChapterId\`, \`caseSensitive: false\`, and short real \`aliases\`.`,
        `   - Remove disposable example person-names and obsolete/duplicate items via \`gw_mutate_entity (target: "character", action: "delete")\` ONLY if they are not referenced in \`gw_get_illustrations\`.`,
        `   - Add missing core concepts and practices that structure the book.`,
        `3. **Read all chapters in order** with \`gw_get_chapter\`.`,
        `4. **Audit across all Non-Fiction lenses (parallelize if supported):**`,
        `   - If your runtime supports parallel subagents (\`invoke_subagent\` or \`gw_mutate_subtask (action: "spawn")\`), dispatch specialized subagents in parallel by lens (they share the book safely via server-side mutex) and consolidate at the end; otherwise run sequentially.`,
        `   - **Thesis & Open Loops:** map core arguments via \`gw_mutate_thread (target: "thread", action: "upsert")\` and flag unanswered promises.`,
        `   - **Conceptual Rigor & Terminology:** save canonical principles via \`gw_mutate_thread (target: "canon", action: "upsert")\` and flag concepts used BEFORE they are introduced or conflicting terms.`,
        `   - **Cases, Practices & Applicability:** flag overly abstract chapters lacking examples or practices.`,
        `   - **Logical Progression, Voice & Clarity:** flag prerequisite gaps, density spikes, and unexplained jargon.`,
        `   - Clean up legacy fiction-style alerts (e.g. "character absent") by marking them \`"resolved"\` via \`gw_mutate_thread (target: "issue", action: "update_status")\`, and upgrade valid alerts with a concrete \`suggestion\`.`,
        `5. **Record the run:** Call \`gw_mutate_thread (target: "audit_run")\` with \`passId: "full"\`, \`issuesReported\`, and an executive \`summary\` with a prioritized action plan.`,
      ].join('\n')
    }
    return [
      `Run a **Full Fiction Editorial Audit** on "${title}" (bookId: "${bookId}") using the Ghost Writer MCP tools.`,
      `First, read \`gw://guide/auditing\` and strictly follow all Golden Rules (NEVER edit .md chapters, ALWAYS include a concrete \`suggestion\` in EVERY \`gw_mutate_thread (target: "issue", action: "upsert")\`, pass \`auditPassId: "full"\`, and finish with \`gw_mutate_thread (target: "audit_run")\` using \`passId: "full"\` and a prioritized \`summary\`).`,
      ``,
      `1. Call \`gw_get_book_overview\`, \`gw_get_characters\`, and \`gw_get_threads\`.`,
      `2. Read all chapters in order with \`gw_get_chapter\`.`,
      `3. Audit **Threads & Loose Ends**, **Continuity & Canon**, **Cast & Arcs**, **Timeline & Pacing**, and **Narrative Voice** (if your runtime supports \`invoke_subagent\` / \`gw_mutate_subtask (action: "spawn")\`, you may run lenses in parallel and consolidate).`,
      `4. Finish with \`gw_mutate_thread (target: "audit_run")\` (\`passId: "full"\`) and deliver a prioritized editorial plan.`,
    ].join('\n')
  }

  if (isNonFiction) {
    return [
      `Faça uma **Auditoria Completa de Não-Ficção (com Limpeza Estrutural)** em "${title}" (bookId: "${bookId}") usando as tools MCP do Ghost Writer.`,
      `Antes de começar, leia o resource \`gw://guide/auditing\` e siga rigorosamente todas as Regras de Ouro (NUNCA edite arquivos .md durante a auditoria, preencha OBRIGATORIAMENTE uma \`suggestion\` prática em TODO \`gw_mutate_thread (target: "issue", action: "upsert")\`, informe \`auditPassId: "full"\`, e finalize com \`gw_mutate_thread (target: "audit_run")\` usando \`passId: "full"\` e um \`summary\` com plano de ação priorizado).`,
      ``,
      `1. **Diagnóstico inicial:** Chame \`gw_get_book_overview\`, \`gw_get_characters\`, \`gw_get_illustrations\` e \`gw_get_threads\`${collectionId ? ` (e \`gw_get_collection_overview\` para "${collectionId}")` : ''}.`,
      `2. **Limpeza e estruturação da Base Conceitual (\`characters.json\`):**`,
      `   - Revise cada ficha existente: classifique pilares/arquétipos como \`entityKind: "concept"\`, ferramentas/exercícios como \`"practice"\` e cenários pedagógicos recorrentes (NUNCA nomes próprios descartáveis de exemplos de 1 parágrafo) como \`"case_study"\` via \`gw_mutate_entity (target: "character", action: "upsert")\`, preenchendo \`definition\`, \`applicationSteps\`, \`commonPitfalls\`, \`introducedInChapterId\`, \`caseSensitive: false\` e \`aliases\` curtos reais.`,
      `   - Remova nomes próprios avulsos de exemplos pontuais e fichas obsoletas/duplicadas com \`gw_mutate_entity (target: "character", action: "delete")\` SOMENTE se não estiverem referenciadas em \`gw_get_illustrations\`.`,
      `   - Cadastre os conceitos-chave e práticas centrais que realmente estruturam a obra.`,
      `3. **Leitura integral em ordem:** Leia todos os capítulos textuais com \`gw_get_chapter\`.`,
      `4. **Auditoria nas 5 lentes de Não-Ficção (paralelize se disponível):**`,
      `   - Se o seu ambiente suportar subagentes paralelos (\`invoke_subagent\` ou \`gw_mutate_subtask (action: "spawn")\`), dispare subagentes especialistas por lente em paralelo (o servidor já protege gravações concorrentes via mutex) e consolide tudo ao final; caso contrário, execute em sequência.`,
      `   - **Tese, Argumentos & Pontas Soltas:** mapeie pilares e promessas didáticas via \`gw_mutate_thread (target: "thread", action: "upsert")\` e aponte argumentos sem fechamento.`,
      `   - **Rigor Conceitual & Terminologia:** registre definições canônicas via \`gw_mutate_thread (target: "canon", action: "upsert")\` e flagre termos conflitantes ou conceitos citados ANTES de serem apresentados.`,
      `   - **Casos, Práticas & Aplicabilidade:** aponte capítulos abstratos demais sem exemplos/quadros/exercícios.`,
      `   - **Progressão Lógica, Densidade & Voz Editorial:** aponte saltos de pré-requisito, capítulos densos sem respiro e jargões sem explicação.`,
      `   - **Limpeza de alertas antigos:** marque alertas obsoletos de ficção (ex.: "personagem ausente" em caso pontual) como \`"resolved"\` via \`gw_mutate_thread (target: "issue", action: "update_status")\` e atualize alertas válidos garantindo \`suggestion\` prática.`,
      `5. **Fechamento obrigatório:** Chame \`gw_mutate_thread (target: "audit_run")\` com \`passId: "full"\`, \`issuesReported\` e um \`summary\` executivo com o plano de ação priorizado.`,
    ].join('\n')
  }

  return [
    `Faça uma **Auditoria Completa de Ficção** em "${title}" (bookId: "${bookId}") usando as tools MCP do Ghost Writer.`,
    `Antes de começar, leia \`gw://guide/auditing\` e siga rigorosamente as Regras de Ouro (NUNCA edite .md durante a auditoria, preencha OBRIGATORIAMENTE \`suggestion\` prática em TODO \`gw_mutate_thread (target: "issue", action: "upsert")\`, informe \`auditPassId: "full"\`, e finalize com \`gw_mutate_thread (target: "audit_run")\` usando \`passId: "full"\` e um \`summary\` priorizado).`,
    ``,
    `1. Chame \`gw_get_book_overview\`, \`gw_get_characters\` e \`gw_get_threads\`.`,
    `2. Leia os capítulos em ordem com \`gw_get_chapter\`.`,
    `3. Audite **Fios & Pontas Soltas**, **Continuidade & Cânone**, **Elenco & Arcos**, **Linha do Tempo & Ritmo** e **Tom Narrativo** (se o ambiente suportar \`invoke_subagent\` / \`gw_mutate_subtask (action: "spawn")\`, você pode rodar as lentes em paralelo e consolidar ao final).`,
    `4. Finalize com \`gw_mutate_thread (target: "audit_run")\` (\`passId: "full"\`) e entregue o plano de ação priorizado.`,
  ].join('\n')
}

export function buildSpecificAuditPrompt(
  passId: AuditPassId,
  params: { bookId: string; title: string; collectionId?: string; bookKind?: BookKind },
  locale: 'pt-BR' | 'en',
): string {
  const { bookId, title, collectionId, bookKind = 'fiction' } = params
  const passes = getAuditPasses(bookKind)
  const passMeta = passes.find((p) => p.id === passId)
  const isNonFiction = bookKind === 'nonfiction'

  const isWritingPass = WRITING_REVIEW_PASSES.some((p) => p.id === passId)
  const writingMeta = WRITING_REVIEW_PASSES.find((p) => p.id === passId)

  if (locale === 'en') {
    if (isWritingPass) {
      const wHeader = `Run a focused **${writingMeta?.titleEn || passId}** writing review on "${title}" (bookId: "${bookId}", type: ${bookKind}) using the Ghost Writer MCP tools.\nFirst, read \`gw://guide/writing-review\`, \`gw_get_book_overview\` (read \`agentContext\`), and \`gw_get_threads\`. Keep .md files read-only, report exact quotes + concrete \`suggestion\` via \`gw_mutate_thread (target: "issue", action: "upsert")\` (with \`auditPassId: "${passId}"\`), and finish with \`gw_mutate_thread (target: "audit_run")\` (\`passId: "${passId}"\`). If helpful on long books, dispatch chapter batches in parallel via \`gw_mutate_subtask (action: "spawn")\`.\n\n`
      switch (passId) {
        case 'prose_flow':
          return `${wHeader}Read chapters in sequence paragraph by paragraph with \`gw_get_chapter\`, also checking chapter-to-chapter edges (end of chapter N-1 → opening of chapter N → hook to N+1). Flag logical jumps and abrupt transitions between paragraphs, sections, or chapters where a natural bridge is missing, and propose 1–2 bridge options in \`suggestion\`.`
        case 'redundancy_conciseness':
          return `${wHeader}${isNonFiction ? 'Call `gw_vector_analysis` first to inspect high-similarity overlaps, then read ' : 'Read '}chapters with \`gw_get_chapter\` to flag repeated explanations, overlapping sections, and inflated prose.`
        case 'clarity_rhythm':
          return `${wHeader}Read chapters with \`gw_get_chapter\` to spot overly dense walls of text, convoluted sentences, and abrupt reading rhythm breaks.`
        case 'style_grammar':
          return `${wHeader}Read chapters with \`gw_get_chapter\` for copy-editing: typos, punctuation, agreement errors, and inconsistent capitalization/terms while preserving the author's voice.`
      }
    }

    const header = `Run a focused **${passMeta?.titleEn || passId}** audit on "${title}" (bookId: "${bookId}", type: ${bookKind}) using the Ghost Writer MCP tools.\nFirst, read the MCP resource \`gw://guide/auditing\` and strictly follow all Golden Rules (read-only on .md chapters, quote real textual evidence, never duplicate existing items, respect issues marked "intentional", ALWAYS provide a concrete actionable \`suggestion\` on EVERY \`gw_mutate_thread (target: "issue", action: "upsert")\` call, ALWAYS pass \`auditPassId: "${passId}"\`, and ALWAYS call \`gw_mutate_thread (target: "audit_run")\` with \`passId: "${passId}"\` and a prioritized \`summary\` at the end). Stay laser-focused on this single lens.\n\n`

    if (isNonFiction) {
      switch (passId) {
        case 'loose_threads':
          return `${header}1. Call gw_get_book_overview and gw_get_threads.\n2. Read chapters in order with gw_get_chapter.\n3. For every core thesis, argument, or conceptual promise:\n   - Record or update it via gw_mutate_thread (target: "thread", action: "upsert") (kind="theme" or "subplot", with beats: planted, developed, resolved).\n   - For any promise or question raised and never answered, call gw_mutate_thread (target: "issue", action: "upsert") with category="loose_thread" and a concrete \`suggestion\`.\n4. Summarize open vs. resolved arguments.`
        case 'continuity':
          return `${header}1. Call gw_get_book_overview, gw_get_characters (concepts/practices/cases), and gw_get_threads.\n2. Read chapters in order with gw_get_chapter.\n3. Extract core definitions and principles into gw_mutate_thread (target: "canon", action: "upsert") (with sourceChapterId).\n4. Flag conflicting terminology, contradictory definitions, or concepts used BEFORE they are introduced via gw_mutate_thread (target: "issue", action: "upsert") (category="continuity" or "world_rule") with exact quotes and a concrete \`suggestion\`.\n5. Summarize verified conceptual issues.`
        case 'characters':
          return `${header}1. Call gw_get_characters, gw_get_book_overview, and gw_get_threads.\n2. Read chapters with gw_get_chapter.\n3. Check coverage of key concepts, practices/tools, and case studies:\n   - Flag chapters that are overly abstract with zero examples/practices, or case studies that contradict the stated principle, via gw_mutate_thread (target: "issue", action: "upsert") (category="character") with a concrete \`suggestion\`.\n   - Update missing concept/practice cards via gw_mutate_entity (target: "character", action: "upsert") if helpful.\n4. Summarize applicability and case coverage.`
        case 'timeline':
          return `${header}1. Call gw_get_book_overview and gw_get_threads.\n2. Read chapters in sequence with gw_get_chapter.\n3. Audit prerequisite ordering (does chapter N assume a framework taught only in N+2?) and didactic pacing/density.\n4. Report progression gaps or sudden density spikes via gw_mutate_thread (target: "issue", action: "upsert") (category="timeline") with exact chapterIds and a concrete \`suggestion\`.\n5. Provide a chapter-by-chapter progression summary.`
        case 'voice':
          return `${header}1. Call gw_get_book_overview (read agentContext: audience, voice, editorial guidelines) and gw_get_tags.\n2. Read chapters with gw_get_chapter.\n3. Check for unexplained jargon, abrupt register shifts, or passages that drift from the declared editorial tone.\n4. Report concrete passages via gw_mutate_thread (target: "issue", action: "upsert") (category="voice") with a concrete \`suggestion\`.\n5. Summarize voice and clarity findings.`
        case 'collection':
          return `${header}1. Call gw_get_collection_overview (collectionId: "${collectionId || bookId}"), gw_get_collection_characters, and gw_get_threads.\n2. Cross-check shared concepts, terminology, and frameworks across all volumes.\n3. Save shared frameworks via gw_mutate_thread (target: "canon", action: "upsert") (scope="collection") and report cross-book contradictions via gw_mutate_thread (target: "issue", action: "upsert") (scope="collection") with a concrete \`suggestion\`.`
        default:
          return header
      }
    }

    switch (passId) {
      case 'loose_threads':
        return `${header}1. Call gw_get_book_overview and gw_get_threads.\n2. Read chapters in order with gw_get_chapter.\n3. For every narrative promise, mystery, recurring motif, or Chekhov's gun:\n   - Record or update it via gw_mutate_thread (target: "thread", action: "upsert") (with exact beats: planted, developed, twist, resolved).\n   - For any promise planted and never paid off, call gw_mutate_thread (target: "issue", action: "upsert") with category="loose_thread" and a concrete \`suggestion\`.\n4. Summarize open vs. resolved threads at the end.`
      case 'continuity':
        return `${header}1. Call gw_get_book_overview and gw_get_threads (to review existing canon).\n2. Read chapters in order with gw_get_chapter.\n3. Extract concrete world/story facts into gw_mutate_thread (target: "canon", action: "upsert") (with sourceChapterId).\n4. Flag every factual contradiction via gw_mutate_thread (target: "issue", action: "upsert") (category="continuity" or "world_rule") with exact conflicting chapterIds + quotes and a concrete \`suggestion\`.\n5. Summarize only verified contradictions.`
      case 'characters':
        return `${header}1. Call gw_get_characters, gw_get_book_overview, and gw_get_threads.\n2. Read chapters with gw_get_chapter.\n3. Check every character against their profile (role, traits, visual style, motives):\n   - Report out-of-character behavior, sudden voice shifts, or unexplained long absences via gw_mutate_thread (target: "issue", action: "upsert") (category="character") with a concrete \`suggestion\`.\n   - Record major character arcs via gw_mutate_thread (target: "thread", action: "upsert") with kind="character_arc".\n4. Summarize character consistency findings.`
      case 'timeline':
        return `${header}1. Call gw_get_book_overview and gw_get_threads.\n2. Read chapters in sequence with gw_get_chapter.\n3. Track explicit and implicit time markers (days, seasons, travel times, ages, before/after).\n4. Report any chronological impossibility, age mismatch, or severe pacing drop via gw_mutate_thread (target: "issue", action: "upsert") (category="timeline") with exact chapterIds and a concrete \`suggestion\`.\n5. Provide a brief chapter-by-chapter timeline check.`
      case 'voice':
        return `${header}1. Call gw_get_book_overview (read agentContext carefully: genre, voice, style constraints) and gw_get_tags.\n2. Read chapters with gw_get_chapter.\n3. Check strictly for narrative voice drift, register breaks, or passages that violate the author's declared tone.\n4. Report concrete passages via gw_mutate_thread (target: "issue", action: "upsert") (category="voice", severity="warning" or "suggestion") with a concrete \`suggestion\`.\n5. Summarize voice consistency without rewriting the author's identity.`
      case 'collection':
        return `${header}1. Call gw_get_collection_overview (collectionId: "${collectionId || bookId}"), gw_get_collection_characters, and gw_get_threads.\n2. Use gw_search_collection and gw_get_chapter to cross-check facts, shared cast, and multi-book arcs between "${title}" and the other books in the collection.\n3. Save cross-book arcs via gw_mutate_thread (target: "thread", action: "upsert") (scope="collection") and shared facts via gw_mutate_thread (target: "canon", action: "upsert") (scope="collection").\n4. Report any cross-book contradiction via gw_mutate_thread (target: "issue", action: "upsert") (scope="collection") with a concrete \`suggestion\`.`
      default:
        return header
    }
  }

  if (isWritingPass) {
    const wHeader = `Faça uma revisão de escrita focada em **${writingMeta?.titlePt || passId}** em "${title}" (bookId: "${bookId}", tipo: ${isNonFiction ? 'não-ficção' : 'ficção'}) usando as tools MCP do Ghost Writer.\nAntes de começar, leia \`gw://guide/writing-review\`, \`gw_get_book_overview\` (leia \`agentContext\`) e \`gw_get_threads\`. Não altere arquivos \`.md\` sem aprovação, registre achados com \`quote\` exata e \`suggestion\` concreta em \`gw_mutate_thread (target: "issue", action: "upsert")\` (\`auditPassId: "${passId}"\`) e finalize com \`gw_mutate_thread (target: "audit_run")\` (\`passId: "${passId}"\`). Em livros longos, você pode paralelizar lotes de capítulos via \`gw_mutate_subtask (action: "spawn")\`.\n\n`
    switch (passId) {
      case 'prose_flow':
        return `${wHeader}Leia os capítulos em sequência parágrafo por parágrafo com \`gw_get_chapter\`, conferindo também as bordas entre capítulos vizinhos (fim do capítulo N-1 → abertura do N → gancho para o N+1). Identifique saltos lógicos e transições bruscas entre parágrafos, seções ou capítulos onde falta uma ponte natural de raciocínio, propondo 1–2 opções de frase-ponte em \`suggestion\`.`
      case 'redundancy_conciseness':
        return `${wHeader}${isNonFiction ? 'Rode \`gw_vector_analysis\` primeiro para checar sobreposições, depois leia ' : 'Leia '}os capítulos com \`gw_get_chapter\` para apontar ideias repetidas, rodeios e trechos redundantes.`
      case 'clarity_rhythm':
        return `${wHeader}Leia os capítulos com \`gw_get_chapter\` para localizar parágrafos-muralha sem respiro, frases labirínticas e quebras de ritmo de leitura.`
      case 'style_grammar':
        return `${wHeader}Leia os capítulos com \`gw_get_chapter\` fazendo copidesque: ortografia, pontuação, crase, concordância e consistência editorial, preservando a voz do autor.`
    }
  }

  const header = `Faça uma auditoria focada de **${passMeta?.titlePt || passId}** em "${title}" (bookId: "${bookId}", tipo: ${isNonFiction ? 'não-ficção' : 'ficção'}) usando as tools MCP do Ghost Writer.\nAntes de começar, leia o resource MCP \`gw://guide/auditing\` e siga rigorosamente as Regras de Ouro (não altere arquivos .md durante a auditoria, cite evidências reais do texto, não duplique alertas existentes, respeite itens marcados como "intentional", preencha OBRIGATORIAMENTE uma sugestão prática em \`suggestion\` em TODO \`gw_mutate_thread (target: "issue", action: "upsert")\`, informe \`auditPassId: "${passId}"\`, e finalize chamando \`gw_mutate_thread (target: "audit_run")\` com \`passId: "${passId}"\` e um \`summary\` objetivo com plano de ação). Mantenha foco cirúrgico apenas nesta lente.\n\n`

  if (isNonFiction) {
    switch (passId) {
      case 'loose_threads':
        return `${header}1. Consulte gw_get_book_overview e gw_get_threads.\n2. Leia os capítulos em ordem com gw_get_chapter.\n3. Para cada tese, argumento central ou promessa didática:\n   - Registre ou atualize via gw_mutate_thread (target: "thread", action: "upsert") (com os beats: planted, developed, resolved).\n   - Para toda promessa ou pergunta aberta sem fechamento claro, registre em gw_mutate_thread (target: "issue", action: "upsert") (category="loose_thread") preenchendo \`suggestion\` com o que ajustar.\n4. Ao final, entregue um resumo dos argumentos abertos vs. resolvidos.`
      case 'continuity':
        return `${header}1. Consulte gw_get_book_overview, gw_get_characters (conceitos/práticas/casos) e gw_get_threads.\n2. Leia os capítulos em ordem com gw_get_chapter.\n3. Extraia definições e princípios objetivos da obra em gw_mutate_thread (target: "canon", action: "upsert") (informando sourceChapterId).\n4. Aponte termos conflitantes, definições contraditórias ou conceitos usados ANTES de serem apresentados via gw_mutate_thread (target: "issue", action: "upsert") (category="continuity" ou "world_rule"), citando os trechos e preenchendo \`suggestion\`.\n5. Liste ao final apenas inconsistências conceituais verificadas.`
      case 'characters':
        return `${header}1. Consulte gw_get_characters, gw_get_book_overview e gw_get_threads.\n2. Leia os capítulos com gw_get_chapter.\n3. Avalie cobertura de conceitos, ferramentas/práticas e estudos de caso:\n   - Aponte capítulos abstratos demais sem exemplos/práticas ou casos que contradizem a teoria via gw_mutate_thread (target: "issue", action: "upsert") (category="character") preenchendo \`suggestion\`.\n   - Se útil, registre novos conceitos/práticas/casos via gw_mutate_entity (target: "character", action: "upsert") usando \`entityKind\` ("concept", "practice" ou "case_study").\n4. Entregue um diagnóstico objetivo de aplicabilidade.`
      case 'timeline':
        return `${header}1. Consulte gw_get_book_overview e gw_get_threads.\n2. Leia os capítulos em sequência com gw_get_chapter.\n3. Audite a ordem lógica dos pré-requisitos (algum capítulo exige um conceito só ensinado depois?) e a densidade didática por capítulo.\n4. Reporte saltos lógicos ou capítulos densos sem respiro via gw_mutate_thread (target: "issue", action: "upsert") (category="timeline") com chapterIds e \`suggestion\` prática.\n5. Entregue um resumo da progressão capítulo a capítulo.`
      case 'voice':
        return `${header}1. Consulte gw_get_book_overview (leia o agentContext: público-alvo, voz e diretrizes editoriais) e gw_get_tags.\n2. Leia os capítulos com gw_get_chapter.\n3. Avalie jargões sem explicação, quebras de registro ou trechos que fogem do tom didático/editorial declarado.\n4. Registre trechos concretos via gw_mutate_thread (target: "issue", action: "upsert") (category="voice") com \`suggestion\` prática.\n5. Faça um resumo preservando a identidade do autor.`
      case 'collection':
        return `${header}1. Consulte gw_get_collection_overview (collectionId: "${collectionId || bookId}"), gw_get_collection_characters e gw_get_threads.\n2. Use gw_search_collection e gw_get_chapter para cruzar conceitos, definições e práticas entre "${title}" e os demais volumes da coleção.\n3. Salve definições compartilhadas via gw_mutate_thread (target: "canon", action: "upsert") (scope="collection") e reporte contradições entre volumes via gw_mutate_thread (target: "issue", action: "upsert") (scope="collection") com \`suggestion\` prática.`
    }
  }

  switch (passId) {
    case 'loose_threads':
      return `${header}1. Consulte gw_get_book_overview e gw_get_threads.\n2. Leia os capítulos em ordem com gw_get_chapter.\n3. Para cada promessa narrativa, mistério, objeto recorrente ou arco:\n   - Registre ou atualize via gw_mutate_thread (target: "thread", action: "upsert") (com os beats: planted, developed, twist, resolved).\n   - Para toda ponta plantada e esquecida sem pagamento, registre em gw_mutate_thread (target: "issue", action: "upsert") (category="loose_thread") preenchendo \`suggestion\`.\n4. Ao final, entregue um resumo dos fios abertos vs. resolvidos.`
    case 'continuity':
      return `${header}1. Consulte gw_get_book_overview e gw_get_threads (para ver o cânone já estabelecido).\n2. Leia os capítulos em ordem com gw_get_chapter.\n3. Extraia fatos objetivos do universo/trama em gw_mutate_thread (target: "canon", action: "upsert") (informando sourceChapterId).\n4. Aponte qualquer contradição factual (lugares, detalhes físicos, objetos, regras do mundo) via gw_mutate_thread (target: "issue", action: "upsert") (category="continuity" ou "world_rule"), citando os chapterIds/trechos e preenchendo \`suggestion\`.\n5. Liste ao final apenas contradições verificadas.`
    case 'characters':
      return `${header}1. Consulte gw_get_characters, gw_get_book_overview e gw_get_threads.\n2. Leia os capítulos com gw_get_chapter.\n3. Compare cada personagem com sua ficha (papel, traços, motivações, estilo):\n   - Registre ações fora de personagem, mudanças bruscas de fala ou sumiços sem explicação via gw_mutate_thread (target: "issue", action: "upsert") (category="character") preenchendo \`suggestion\`.\n   - Registre os arcos principais via gw_mutate_thread (target: "thread", action: "upsert") com kind="character_arc".\n4. Entregue um diagnóstico objetivo do elenco.`
    case 'timeline':
      return `${header}1. Consulte gw_get_book_overview e gw_get_threads.\n2. Leia os capítulos em sequência com gw_get_chapter.\n3. Rastreie marcadores explícitos e implícitos de tempo (dias, noites, estações, deslocamentos, idades, ordem dos eventos).\n4. Reporte impossibilidades cronológicas, conflitos de idade ou quedas bruscas de ritmo via gw_mutate_thread (target: "issue", action: "upsert") (category="timeline") com os chapterIds exatos e \`suggestion\`.\n5. Entregue um resumo cronológico por capítulo.`
    case 'voice':
      return `${header}1. Consulte gw_get_book_overview (leia o agentContext com atenção: gênero, voz narrativa e restrições) e gw_get_tags.\n2. Leia os capítulos com gw_get_chapter.\n3. Avalie estritamente desvios de voz narrativa, quebras de registro ou trechos que fogem do tom declarado pelo autor.\n4. Registre trechos concretos via gw_mutate_thread (target: "issue", action: "upsert") (category="voice", severity="warning" ou "suggestion") preenchendo \`suggestion\`.\n5. Faça um resumo preservando a identidade do autor.`
    case 'collection':
      return `${header}1. Consulte gw_get_collection_overview (collectionId: "${collectionId || bookId}"), gw_get_collection_characters e gw_get_threads.\n2. Use gw_search_collection e gw_get_chapter para cruzar fatos, personagens compartilhados e fios entre "${title}" e os demais livros da coleção.\n3. Salve fios que atravessam livros via gw_mutate_thread (target: "thread", action: "upsert") (scope="collection") e fatos do universo via gw_mutate_thread (target: "canon", action: "upsert") (scope="collection").\n4. Reporte contradições entre livros via gw_mutate_thread (target: "issue", action: "upsert") (scope="collection") preenchendo \`suggestion\`.`
    default:
      return header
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
      issue.suggestion ? `**Previous AI suggestion:** ${issue.suggestion}` : '',
      `**Locations:**`,
      locationsText,
      ``,
      `Follow this workflow strictly:`,
      `1. Read \`gw_get_book_overview\` (to honor my narrative voice and style) and read the cited chapters with \`gw_get_chapter\`.`,
      `2. **Do NOT edit any .md chapter yet.** Propose 2 to 3 distinct editorial options to resolve this (including leaving it intentional if it serves a sequel or mystery), explaining the impact of each.`,
      `3. Wait for me to choose or blend an option.`,
      `4. Only after I approve: apply surgical edits via \`gw_mutate_chapter (action: "replace")\` and update this alert's status via \`gw_mutate_thread (target: "issue", action: "update_status")\` ("resolved" or "intentional").`,
    ]
      .filter(Boolean)
      .join('\n')
  }

  return [
    `Vamos trabalhar juntos neste alerta de coerência específico em "${title}" (bookId: "${bookId}") usando as tools MCP do Ghost Writer.`,
    ``,
    `**Alerta (${issue.id}):** ${issue.title}`,
    `**Detalhes:** ${issue.description}`,
    issue.suggestion ? `**Sugestão anterior da IA:** ${issue.suggestion}` : '',
    `**Trechos envolvidos:**`,
    locationsText,
    ``,
    `Siga este fluxo rigorosamente:`,
    `1. Leia \`gw_get_book_overview\` (para respeitar minha voz narrativa e estilo) e leia os capítulos citados com \`gw_get_chapter\`.`,
    `2. **NÃO edite nenhum capítulo .md ainda.** Me proponha de 2 a 3 caminhos editoriais distintos para resolver isso (incluindo deixar intencional se fizer sentido para a obra ou continuação), explicando o efeito de cada opção.`,
    `3. Aguarde eu escolher ou combinar uma ideia.`,
    `4. Só depois da minha aprovação: faça a edição cirúrgica via \`gw_mutate_chapter (action: "replace")\` e atualize o status deste alerta via \`gw_mutate_thread (target: "issue", action: "update_status")\` ("resolved" ou "intentional").`,
  ]
    .filter(Boolean)
    .join('\n')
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
      `4. Only after I approve: apply surgical edits via \`gw_mutate_chapter (action: "replace")\` and update this thread via \`gw_mutate_thread (target: "thread", action: "upsert")\`.`,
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
    `4. Só depois da minha aprovação: faça a edição cirúrgica via \`gw_mutate_chapter (action: "replace")\` e atualize o fio via \`gw_mutate_thread (target: "thread", action: "upsert")\`.`,
  ]
    .filter(Boolean)
    .join('\n')
}
