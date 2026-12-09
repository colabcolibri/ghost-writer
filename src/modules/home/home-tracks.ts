export type HomeTrack = 'fiction' | 'nonfiction'

export interface EditorialChapterItem {
  roman: string
  eyebrow: string
  title: string
  desc: string
  note: string
}

export interface NonFictionBlueprintCard {
  eyebrow: string
  title: string
  desc: string
  tags: string[]
}

export interface HomeTrackContent {
  id: HomeTrack
  label: string
  tagline: string
  highlights: string[]
  studioEyebrow: string
  studioTitle: string
  studioSubtitle: string
  chaptersEyebrow: string
  chaptersTitle: string
  chapters: EditorialChapterItem[]
  nonfictionCards?: NonFictionBlueprintCard[]
  nonfictionEyebrow?: string
  nonfictionTitle?: string
  nonfictionDesc?: string
}

export function getHomeTrackContent(track: HomeTrack, isEn: boolean): HomeTrackContent {
  if (track === 'nonfiction') {
    return {
      id: 'nonfiction',
      label: isEn ? 'Non-Fiction' : 'Não-Ficção',
      tagline: isEn
        ? 'Technical books, guides, essays, and methods — structured with theses, evidence, and research files.'
        : 'Livros técnicos, guias, ensaios e métodos — estruturados com teses, evidências e base de pesquisa.',
      highlights: isEn
        ? ['Pillars & Theses', 'Evidence & Sources', 'referencias/ (CSV & MD)', '6 AI Audits']
        : ['Pilares & Teses', 'Evidências & Fontes', 'referencias/ (CSV e MD)', '6 Auditorias de IA'],
      studioEyebrow: isEn ? 'Non-Fiction Studio' : 'O Ateliê · Não-Ficção',
      studioTitle: isEn
        ? 'Turn research, frameworks, and field notes into a cohesive book.'
        : 'Transforme pesquisa, frameworks e notas de campo em um livro coeso.',
      studioSubtitle: isEn
        ? 'Organize arguments by Parts, connect principles to empirical sources, drop CSV/Markdown research into the knowledge folder, and audit clarity and consistency across every chapter.'
        : 'Organize argumentos por Partes, conecte princípios a fontes e dados reais, guarde pesquisas em CSV/Markdown na base de conhecimento e audite clareza e coerência em cada capítulo.',
      nonfictionEyebrow: isEn ? 'Built for Non-Fiction Authors' : 'Estrutura para Não-Ficção',
      nonfictionTitle: isEn
        ? 'From raw research and frameworks to a print-ready book.'
        : 'Da pesquisa bruta e frameworks ao livro pronto para publicar.',
      nonfictionDesc: isEn
        ? 'Every layer adapts its vocabulary and AI playbooks automatically when your book is set to Non-Fiction.'
        : 'Toda a interface e os playbooks de IA se adaptam automaticamente quando o livro está no modo Não-Ficção.',
      nonfictionCards: [
        {
          eyebrow: isEn ? 'Guided Playbook' : 'Playbook Guiado',
          title: isEn
            ? 'Start from thesis, audience, and structure'
            : 'Comece pela tese, público e estrutura',
          desc: isEn
            ? 'The AI interviews you on promise, core thesis, target reader, and chapter outline before drafting a single page.'
            : 'A IA conduz uma entrevista sobre promessa, tese central, leitor ideal e estrutura de capítulos antes da primeira página.',
          tags: isEn ? ['bookKind: nonfiction', 'Outline & Parts'] : ['Modo Não-Ficção', 'Partes & Capítulos'],
        },
        {
          eyebrow: isEn ? 'Knowledge Base · referencias/' : 'Base de Conhecimento · referencias/',
          title: isEn
            ? 'Markdown, TXT, and CSV files your AI reads'
            : 'Arquivos Markdown, TXT e CSV que a IA consulta',
          desc: isEn
            ? 'Keep interview transcripts, skill matrices, tables, and research notes inside the book folder — searchable via MCP.'
            : 'Guarde transcrições, matrizes de habilidades, tabelas e notas de pesquisa na pasta do livro — consultáveis via MCP.',
          tags: ['CSV', 'Markdown', 'MCP Search'],
        },
        {
          eyebrow: isEn ? 'Principles & Evidence' : 'Princípios & Evidências',
          title: isEn
            ? 'Connect theses, case studies, and citations'
            : 'Conecte teses, casos de estudo e fontes',
          desc: isEn
            ? 'Record theses, principles, data points, and case studies with external references, linked didactic personas, and pillar tags.'
            : 'Registre teses, princípios, dados e casos com referência bibliográfica, personas didáticas vinculadas e tags transversais.',
          tags: isEn ? ['Thesis', 'Principle', 'Evidence', 'Case study'] : ['Tese', 'Princípio', 'Dado', 'Caso'],
        },
      ],
      chaptersEyebrow: isEn ? 'Non-Fiction Workflow' : 'Para quem escreve Não-Ficção',
      chaptersTitle: isEn
        ? 'What changes when your ideas have structure, sources, and living memory.'
        : 'O que muda quando suas ideias ganham estrutura, fontes e memória viva.',
      chapters: [
        {
          roman: 'I',
          eyebrow: isEn ? 'Drafting, Voice & Live Sync' : 'Escrita, Ditado & Tempo Real',
          title: isEn
            ? 'Write, dictate frameworks by voice, and watch edits land live'
            : 'Escreva, dite ideias por voz e veja a IA lapidar o texto ao vivo',
          desc: isEn
            ? 'Move from frontmatter to afterword in continuous Mapped Mode. Chat with your AI in the floating studio drawer, dictate thoughts in real time, and see changes appear live.'
            : 'Do pré-textual ao posfácio em sequência contínua. Converse com seu agente no chat flutuante, dite conceitos em tempo real e acompanhe as edições surgirem no texto sem recarregar.',
          note: isEn
            ? 'Zero copy-paste between chat windows and your manuscript.'
            : 'Zero copia-e-cola entre janelas de chat e o manuscrito.',
        },
        {
          roman: 'II',
          eyebrow: isEn ? 'Pillars, Principles & 6 Audits' : 'Pilares, Princípios & 6 Auditorias',
          title: isEn
            ? 'Keep every thesis, definition, and argument consistent'
            : 'Mantenha cada tese, definição e argumento coerente do início ao fim',
          desc: isEn
            ? 'Track book pillars across chapters, lock core principles and empirical evidence into the Canon with external references, and run 6 AI audits with full provenance on every card.'
            : 'Acompanhe pilares do livro capítulo a capítulo, consolide princípios e evidências no Cânone com fonte externa e rode 6 auditorias de IA com rastreabilidade em cada card.',
          note: isEn
            ? 'Spot contradicting claims or forgotten promises before publishing.'
            : 'Detecte afirmações conflitantes ou promessas esquecidas antes de publicar.',
        },
        {
          roman: 'III',
          eyebrow: isEn ? 'Knowledge Base & Personas' : 'Base de Conhecimento & Personas',
          title: isEn
            ? 'Drop research CSVs and Markdown docs straight into the book'
            : 'Coloque planilhas CSV e documentos de pesquisa direto no livro',
          desc: isEn
            ? 'Store datasets, syllabi, and reference notes in referencias/, and optionally define didactic personas or recurring case studies with dedicated dossiers.'
            : 'Guarde tabelas, ementas e notas de apoio em referencias/, e opcionalmente cadastre personas didáticas ou casos recorrentes com dossiê próprio.',
          note: isEn
            ? 'Your AI reads your actual research instead of guessing.'
            : 'Sua IA consulta sua pesquisa real em vez de improvisar.',
        },
        {
          roman: 'IV',
          eyebrow: isEn ? 'Multi-Volume Series' : 'Séries & Coleções de Manuais',
          title: isEn
            ? 'Scale one method into a multi-book collection'
            : 'Transforme um método em uma coleção de vários volumes',
          desc: isEn
            ? 'Group handbooks, workbooks, and sequels into one collection with shared principles, terminology, and cross-book coherence checks.'
            : 'Agrupe manuais, guias práticos e continuações na mesma coleção com princípios, terminologia e auditoria compartilhados entre volumes.',
          note: isEn
            ? 'Volume 1, Volume 2, and unified glossary across all of them.'
            : 'Volume 1, Volume 2 e glossário unificado entre todos eles.',
        },
        {
          roman: 'V',
          eyebrow: isEn ? 'Git Safety & A5 Print' : 'Segurança Git & Diagramação A5',
          title: isEn
            ? 'Test bold structural edits and export print-ready A5 PDFs'
            : 'Teste reestruturações sem medo e exporte PDF A5 pronto para imprimir',
          desc: isEn
            ? 'Every AI or manual change saves an automatic snapshot you can restore in one click — and when ready, preview and export a clean A5 typeset edition.'
            : 'Cada alteração salva um snapshot automático para voltar atrás com 1 clique — e, ao finalizar, visualize e exporte seu livro diagramado em A5.',
          note: isEn
            ? 'Local Markdown and JSON files you own forever.'
            : 'Arquivos locais em Markdown e JSON que pertencem a você.',
        },
      ],
    }
  }

  return {
    id: 'fiction',
    label: isEn ? 'Fiction' : 'Ficção',
    tagline: isEn
      ? 'Novels, short stories, and series — with living characters, story threads, world canon, and artwork.'
      : 'Romances, contos e séries — com elenco vivo, fios narrativos, regras do universo e ilustrações.',
    highlights: isEn
      ? ['Story Threads', 'World Canon', 'Cast Dossiers & 3×4', 'Illustrations & Series']
      : ['Fios da História', 'Cânone do Universo', 'Dossiês & 3×4', 'Ilustrações & Séries'],
    studioEyebrow: isEn ? 'Fiction Studio' : 'O Ateliê · Ficção',
    studioTitle: isEn
      ? 'The writer’s desk, built for creating worlds in partnership with AI.'
      : 'A mesa do escritor, preparada para criar mundos em parceria com a IA.',
    studioSubtitle: isEn
      ? 'GW pairs an embedded AI studio chat (with voice dictation and live sync) with living story threads, world canon, character dossiers, 3×4 portraits, and 6 editorial audits.'
      : 'O GW une um chat de IA integrado (com ditado por voz e atualização ao vivo no texto) a uma estrutura viva de fios narrativos, cânone, dossiês de elenco, retratos 3×4 e 6 auditorias editoriais.',
    chaptersEyebrow: isEn ? 'For fiction writers' : 'Para quem escreve Ficção',
    chaptersTitle: isEn
      ? 'What changes when your story has a true editorial atelier.'
      : 'O que muda quando sua história ganha um ateliê de verdade.',
    chapters: [
      {
        roman: 'I',
        eyebrow: isEn ? 'Flow, Voice & Live Sync' : 'Ritmo, Voz & Tempo Real',
        title: isEn
          ? 'Write, dictate by voice, and watch AI edits land live'
          : 'Escreva, dite por voz e veja a IA editar a cena ao vivo',
        desc: isEn
          ? 'From cover to afterword, every section stays in place. Chat with your AI in the floating studio drawer, dictate scenes in real time, and see changes appear live without refreshing.'
          : 'Do pré-textual ao posfácio, cada parte fica no seu lugar. Converse com seu agente no chat flutuante, dite ideias em tempo real e acompanhe as mudanças surgirem no texto sem recarregar.',
        note: isEn
          ? 'No lost tabs, no broken focus in the middle of a scene.'
          : 'Sem abas perdidas, sem quebrar o foco no meio de uma cena.',
      },
      {
        roman: 'II',
        eyebrow: isEn ? 'Threads, Canon & 6 Audits' : 'Fios, Cânone & 6 Auditorias',
        title: isEn
          ? 'Never lose a planted clue, rule, or timeline beat'
          : 'Nunca perca uma pista plantada, regra do mundo ou linha do tempo',
        desc: isEn
          ? 'Track story threads beat by beat, build a living world canon linked to characters and chapters, and run 6 specialized AI audits with provenance on every card.'
          : 'Acompanhe fios narrativos cena a cena, mantenha um cânone vivo ligado a personagens e capítulos e rode 6 auditorias de IA com rastreabilidade em cada card.',
        note: isEn
          ? 'Every alert quotes the real text and remembers which audit found it.'
          : 'Cada alerta cita o texto real e registra exatamente qual auditoria o encontrou.',
      },
      {
        roman: 'III',
        eyebrow: isEn ? 'Dossiers, 3×4 Portraits & Knowledge' : 'Dossiês, 3×4 & Base de Conhecimento',
        title: isEn
          ? 'Deep character dossiers and visual consistency across scenes'
          : 'Dossiês profundos de elenco e consistência visual nas ilustrações',
        desc: isEn
          ? 'Give each character writing voice, arc, quotes, and a dedicated 3×4 portrait as visual reference — plus a referencias/ folder for lore sheets and research files.'
          : 'Dê a cada personagem voz de escrita, arco, frases e retrato 3×4 para consistência visual — além da pasta referencias/ para fichas extensas e pesquisa.',
        note: isEn
          ? 'One source of truth for prose, dialogue, and artwork.'
          : 'Uma fonte única de verdade para prosa, falas e ilustrações.',
      },
      {
        roman: 'IV',
        eyebrow: isEn ? 'Worlds & Sequels' : 'Universos & Continuações',
        title: isEn
          ? 'When one book asks for a sequel'
          : 'Quando um livro pede uma continuação',
        desc: isEn
          ? 'A growing story should never start from scratch. Group books into a collection and carry shared characters, ongoing threads, and canon across every volume.'
          : 'Uma história que cresce não precisa recomeçar do zero. Agrupe livros em uma coleção e leve elenco compartilhado, fios em aberto e cânone de um volume ao outro.',
        note: isEn
          ? 'Book 1, Book 2, and as many books as your story asks for.'
          : 'Livro 1, Livro 2 e quantos livros a sua história pedir.',
      },
      {
        roman: 'V',
        eyebrow: isEn ? 'Freedom to Experiment & Print' : 'Liberdade & Diagramação A5',
        title: isEn
          ? 'Test bold rewrites safely and export a print-ready A5 book'
          : 'Teste reescritas sem medo e exporte seu livro diagramado em A5',
        desc: isEn
          ? 'Every edit creates an automatic Git snapshot for 1-click rollback, and when the manuscript is ready you can read in paper/night mode and export an A5 PDF.'
          : 'Cada edição cria um snapshot automático para voltar atrás com 1 clique — e, quando estiver pronto, leia em modo papel ou noturno e exporte em PDF A5.',
        note: isEn
          ? 'Page-by-page preview faithful to the printed edition.'
          : 'Prévia fiel ao livro impresso, página por página.',
      },
    ],
  }
}
