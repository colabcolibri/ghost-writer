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
        ? 'Guides, essays, and practical books — turning your notes and research into clear chapters.'
        : 'Guias, ensaios e livros práticos — transforme suas notas e pesquisas em capítulos claros.',
      highlights: isEn
        ? ['Clear Structure', 'Notes & Research', 'Consistency Review', 'Print-Ready PDF']
        : ['Estrutura Clara', 'Notas & Pesquisas', 'Revisão de Coerência', 'Pronto para Imprimir'],
      studioEyebrow: isEn ? 'Non-Fiction Studio' : 'O Ateliê · Não-Ficção',
      studioTitle: isEn
        ? 'Turn your experience, notes, and research into a real book.'
        : 'Transforme sua experiência, notas e pesquisas em um livro de verdade.',
      studioSubtitle: isEn
        ? 'Organize chapters by theme, keep your spreadsheets and reference notes right inside the book, write side by side with AI, and review clarity from start to finish.'
        : 'Organize capítulos por tema, guarde suas planilhas e anotações dentro do próprio livro, escreva lado a lado com a IA e revise a clareza do começo ao fim.',
      nonfictionEyebrow: isEn ? 'Built for Non-Fiction Authors' : 'Feito para quem escreve Não-Ficção',
      nonfictionTitle: isEn
        ? 'From scattered notes and spreadsheets to a print-ready book.'
        : 'Das anotações soltas ao livro diagramado e pronto para publicar.',
      nonfictionDesc: isEn
        ? 'When you choose Non-Fiction, the entire studio adapts its vocabulary and AI guidance to books of ideas, methods, and guides.'
        : 'Ao escolher Não-Ficção, toda a interface e o apoio da IA se adaptam automaticamente para livros de ideias, guias e métodos.',
      nonfictionCards: [
        {
          eyebrow: isEn ? 'Guided Start' : 'Começo Guiado',
          title: isEn
            ? 'Start from your core idea, reader, and outline'
            : 'Comece pela ideia central, leitor e sumário',
          desc: isEn
            ? 'Before you write page one, the AI interviews you about your book’s promise, target reader, and chapter plan so you never feel lost.'
            : 'Antes da primeira página, a IA conversa com você sobre a promessa do livro, quem vai ler e a ordem dos capítulos para você escrever com clareza.',
          tags: isEn ? ['Non-Fiction Mode', 'Parts & Chapters'] : ['Modo Não-Ficção', 'Partes & Capítulos'],
        },
        {
          eyebrow: isEn ? 'Your Research Folder' : 'Pasta de Pesquisas',
          title: isEn
            ? 'Drop tables, transcripts, and notes for the AI to read'
            : 'Guarde tabelas, entrevistas e notas que a IA consulta',
          desc: isEn
            ? 'Put your spreadsheets, lesson notes, and research documents inside the book folder — your AI reads your real material instead of making things up.'
            : 'Coloque planilhas, roteiros de aula e notas de pesquisa na pasta do livro — a IA consulta seu material real em vez de inventar informação.',
          tags: isEn ? ['Tables & Spreadsheets', 'Notes', 'Direct Lookup'] : ['Planilhas', 'Anotações', 'Consulta Direta'],
        },
        {
          eyebrow: isEn ? 'Ideas & Examples' : 'Ideias & Exemplos',
          title: isEn
            ? 'Keep principles, case studies, and sources connected'
            : 'Conecte princípios, casos reais e fontes',
          desc: isEn
            ? 'Save your key ideas, data points, and real-life stories with their references so the whole book stays aligned from first chapter to last.'
            : 'Registre suas teses, dados e histórias reais com as fontes para manter o livro inteiro coerente do primeiro ao último capítulo.',
          tags: isEn ? ['Key Idea', 'Principle', 'Data', 'Case Study'] : ['Ideia-chave', 'Princípio', 'Dado', 'Caso Real'],
        },
      ],
      chaptersEyebrow: isEn ? 'In your daily writing' : 'No dia a dia de quem escreve',
      chaptersTitle: isEn
        ? 'What changes when your book has a studio built for real writing.'
        : 'O que muda quando o seu livro ganha um estúdio feito para escrever de verdade.',
      chapters: [
        {
          roman: 'I',
          eyebrow: isEn ? 'Writing, Voice & Live Edits' : 'Escrita, Voz & Edição ao Vivo',
          title: isEn
            ? 'Write, speak your ideas out loud, and watch edits appear live'
            : 'Escreva, fale suas ideias no microfone e veja o texto evoluir ao vivo',
          desc: isEn
            ? 'Move from cover to afterword in one continuous flow. Talk to your AI in the side chat, dictate thoughts by voice, and see refinements appear right in the chapter.'
            : 'Da abertura ao posfácio em sequência contínua. Converse com a IA no chat lateral, dite ideias por voz e acompanhe os ajustes aparecerem direto no texto.',
          note: isEn
            ? 'Zero copy-paste between chat windows and your manuscript.'
            : 'Zero copia-e-cola entre janelas de chat e o manuscrito.',
        },
        {
          roman: 'II',
          eyebrow: isEn ? 'Coherence & Smart Review' : 'Coerência & Revisão Inteligente',
          title: isEn
            ? 'Keep every argument, definition, and promise consistent'
            : 'Mantenha cada ideia, definição e promessa coerente do início ao fim',
          desc: isEn
            ? 'Track main themes across chapters, save core principles with their sources, and run specialized AI reviews that point to the exact paragraph whenever something conflicts.'
            : 'Acompanhe os pilares do livro capítulo a capítulo, guarde princípios com suas fontes e rode revisões de IA que mostram o parágrafo exato quando algo não bate.',
          note: isEn
            ? 'Spot contradicting claims or forgotten promises before publishing.'
            : 'Encontre contradições ou promessas esquecidas antes de publicar.',
        },
        {
          roman: 'III',
          eyebrow: isEn ? 'Your Real Research' : 'Suas Pesquisas Reais',
          title: isEn
            ? 'Put your spreadsheets and study notes straight into the book'
            : 'Coloque suas planilhas e anotações de pesquisa direto no livro',
          desc: isEn
            ? 'Keep tables, outlines, and interview notes inside your book’s reference folder, and optionally create reader profiles or recurring case studies.'
            : 'Guarde tabelas, ementas e entrevistas na pasta de referências do livro e, se quiser, crie perfis de leitor ou casos recorrentes com ficha própria.',
          note: isEn
            ? 'Your AI reads your actual research instead of guessing.'
            : 'Sua IA consulta sua pesquisa real em vez de improvisar.',
        },
        {
          roman: 'IV',
          eyebrow: isEn ? 'Multi-Volume Series' : 'Séries & Coleções',
          title: isEn
            ? 'Grow one method into a multi-book collection'
            : 'Transforme um método em uma coleção de vários livros',
          desc: isEn
            ? 'Group guides, workbooks, and sequels into one collection with shared principles, terms, and consistency checks across volumes.'
            : 'Agrupe manuais, livros práticos e continuações na mesma coleção compartilhando conceitos, termos e revisões entre volumes.',
          note: isEn
            ? 'Volume 1, Volume 2, and one unified voice across all of them.'
            : 'Volume 1, Volume 2 e a mesma voz unificada em todos eles.',
        },
        {
          roman: 'V',
          eyebrow: isEn ? '1-Click Undo & A5 Print' : 'Voltar Atrás em 1 Clique & PDF A5',
          title: isEn
            ? 'Try bold rewrites without fear and export a print-ready A5 PDF'
            : 'Teste reestruturações sem medo e exporte o PDF pronto para imprimir',
          desc: isEn
            ? 'Every manual or AI edit saves an automatic backup point you can restore in one click — and when finished, preview and export a clean A5 typeset book.'
            : 'Cada alteração salva uma cópia de segurança automática para voltar atrás com 1 clique — e, ao finalizar, veja a prévia e baixe seu livro diagramado em A5.',
          note: isEn
            ? 'Simple files on your computer that belong to you forever.'
            : 'Arquivos simples no seu computador que pertencem a você para sempre.',
        },
      ],
    }
  }

  return {
    id: 'fiction',
    label: isEn ? 'Fiction' : 'Ficção',
    tagline: isEn
      ? 'Novels, short stories, and series — with characters, plot clues, and artwork always in sync.'
      : 'Romances, contos e séries — com personagens, trama e ilustrações sempre em sintonia.',
    highlights: isEn
      ? ['Characters & Cast', 'Plot Memory', 'Consistency Review', 'Illustrations & Series']
      : ['Personagens & Elenco', 'Memória da Trama', 'Revisão de Coerência', 'Ilustrações & Séries'],
    studioEyebrow: isEn ? 'Fiction Studio' : 'O Ateliê · Ficção',
    studioTitle: isEn
      ? 'Write your story alongside an AI that remembers every detail.'
      : 'Escreva sua história ao lado de uma IA que lembra de cada detalhe.',
    studioSubtitle: isEn
      ? 'Write or dictate scenes while chatting with AI right beside your text — with character sheets, plot clues, illustrations, and automatic coherence reviews all in one place.'
      : 'Escreva ou dite cenas conversando com a IA ao lado do texto — com fichas de personagens, pistas da trama, ilustrações e revisão automática de coerência no mesmo lugar.',
    chaptersEyebrow: isEn ? 'In your daily writing' : 'No dia a dia de quem escreve',
    chaptersTitle: isEn
      ? 'What changes when your story has a studio built for real writing.'
      : 'O que muda quando sua história ganha um estúdio feito para escrever de verdade.',
    chapters: [
      {
        roman: 'I',
        eyebrow: isEn ? 'Writing, Voice & Live Edits' : 'Escrita, Voz & Edição ao Vivo',
        title: isEn
          ? 'Write, dictate scenes by voice, and watch edits appear live'
          : 'Escreva, dite cenas por voz e veja a IA lapidar o texto ao vivo',
        desc: isEn
          ? 'From cover to afterword, every chapter stays in order. Chat with your AI beside the page, speak ideas into the mic, and watch changes land right in the scene.'
          : 'Da capa ao posfácio, cada parte fica no seu lugar. Converse com a IA ao lado do texto, dite ideias no microfone e acompanhe as mudanças surgirem direto na cena.',
        note: isEn
          ? 'No lost tabs, no copy-paste breaking your flow.'
          : 'Sem abas perdidas, sem copia-e-cola quebrando o foco.',
      },
      {
        roman: 'II',
        eyebrow: isEn ? 'Plot Memory & Smart Review' : 'Memória da Trama & Revisão',
        title: isEn
          ? 'Never forget a planted clue, world rule, or timeline detail'
          : 'Nunca esqueça uma pista plantada, regra do mundo ou detalhe do tempo',
        desc: isEn
          ? 'Track subplots scene by scene, keep your world rules linked to characters and chapters, and ask the AI to scan the whole book for plot holes or contradictions.'
          : 'Acompanhe tramas secundárias cena a cena, mantenha as regras do mundo ligadas aos personagens e peça para a IA revisar o livro inteiro procurando furos ou contradições.',
        note: isEn
          ? 'Every alert shows the exact paragraph so you decide what to change.'
          : 'Cada alerta aponta o trecho exato para você decidir o que ajustar.',
      },
      {
        roman: 'III',
        eyebrow: isEn ? 'Cast Sheets & Visual Consistency' : 'Fichas de Elenco & Visual Consistente',
        title: isEn
          ? 'Remember how each character speaks — and how they look'
          : 'Lembre como cada personagem fala — e qual é a aparência dele',
        desc: isEn
          ? 'Keep each character’s voice, personality, and 3×4 reference portrait in one place so dialogues stay authentic and scene illustrations always look like the same person.'
          : 'Guarde o jeito de falar, o arco e o retrato 3×4 de cada personagem no mesmo lugar para que os diálogos soem verdadeiros e as ilustrações mantenham sempre o mesmo rosto.',
        note: isEn
          ? 'One source of truth for dialogues, personality, and artwork.'
          : 'Um só lugar para voz, personalidade e ilustrações.',
      },
      {
        roman: 'IV',
        eyebrow: isEn ? 'Worlds & Sequels' : 'Universos & Continuações',
        title: isEn
          ? 'When one book asks for a sequel'
          : 'Quando um livro pede uma continuação',
        desc: isEn
          ? 'A growing story should never start from scratch. Group books into a collection and carry shared characters, open plot threads, and world rules into every new volume.'
          : 'Uma história que cresce não precisa recomeçar do zero. Agrupe livros em uma coleção e leve elenco, pistas em aberto e regras do mundo de um volume ao outro.',
        note: isEn
          ? 'Book 1, Book 2, and as many books as your story asks for.'
          : 'Livro 1, Livro 2 e quantos livros a sua história pedir.',
      },
      {
        roman: 'V',
        eyebrow: isEn ? '1-Click Undo & A5 Print' : 'Voltar Atrás em 1 Clique & PDF A5',
        title: isEn
          ? 'Try bold rewrites without fear and export a print-ready A5 book'
          : 'Teste reescritas sem medo e exporte seu livro diagramado em A5',
        desc: isEn
          ? 'Every edit saves an automatic backup point so you can undo in 1 click — and when your story is ready, preview it in paper or night mode and download an A5 PDF.'
          : 'Cada edição salva um ponto de segurança automático para voltar atrás com 1 clique — e, quando estiver pronto, leia em modo papel ou noturno e baixe o PDF em A5.',
        note: isEn
          ? 'Page-by-page preview faithful to the printed edition.'
          : 'Prévia fiel ao livro impresso, página por página.',
      },
    ],
  }
}
