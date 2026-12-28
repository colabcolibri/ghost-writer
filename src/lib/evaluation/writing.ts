export const WRITING_REVIEW_PASSES = [
  {
    id: 'prose_flow',
    titlePt: 'Continuidade de Prosa & Saltos Lógicos',
    titleEn: 'Prose Continuity & Logical Jumps',
    descPt:
      'Detecta saltos lógicos entre parágrafos/seções e sugere pontes naturais sem engessar o texto.',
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
] as const
