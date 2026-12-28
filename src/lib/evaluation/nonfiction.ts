export const NONFICTION_AUDIT_PASSES = [
  {
    id: 'thesis',
    titlePt: 'Tese e promessa ao leitor',
    titleEn: 'Thesis and reader promise',
    descPt: 'Verifica se promessas conceituais e argumentos abertos recebem fechamento claro.',
    descEn: 'Checks whether conceptual promises and open arguments reach clear closure.',
  },
  {
    id: 'terminology',
    titlePt: 'Rigor Conceitual & Terminologia',
    titleEn: 'Conceptual Rigor & Terminology',
    descPt:
      'Caça termos conflitantes, definições contraditórias e conceitos usados antes de serem explicados.',
    descEn:
      'Catches conflicting terms, contradictory definitions, and concepts used before introduction.',
  },
  {
    id: 'practice',
    titlePt: 'Casos, Práticas & Aplicabilidade',
    titleEn: 'Cases, Practices & Applicability',
    descPt: 'Avalia equilíbrio entre teoria, estudos de caso e ferramentas práticas por capítulo.',
    descEn: 'Audits balance between theory, case studies, and practical exercises per chapter.',
  },
  {
    id: 'learning_order',
    titlePt: 'Progressão Lógica & Densidade Didática',
    titleEn: 'Logical Progression & Didactic Pacing',
    descPt: 'Audita ordem dos pré-requisitos, sobrecarga de conceitos e capítulos densos sem respiro.',
    descEn: 'Audits prerequisite ordering, concept overload, and dense chapters lacking breathing room.',
  },
  {
    id: 'editorial_voice',
    titlePt: 'Voz Editorial & Clareza',
    titleEn: 'Editorial Voice & Clarity',
    descPt: 'Avalia clareza, jargões sem explicação e aderência ao tom definido pelo autor.',
    descEn: 'Checks clarity, unexplained jargon, and adherence to the author’s declared tone.',
  },
  {
    id: 'argument',
    titlePt: 'Argumentação',
    titleEn: 'Argumentation',
    descPt: 'Relacione premissas, inferências e conclusões. Procure saltos e objeções relevantes.',
    descEn: 'Trace premises, inference and conclusions. Test gaps and objections.',
  },
  {
    id: 'evidence',
    titlePt: 'Evidências e limites',
    titleEn: 'Evidence and limits',
    descPt:
      'Diferencie relato, hipótese e afirmação verificável. Confira o alcance da evidência sem inventar fontes.',
    descEn:
      'Separate experience, hypotheses and verifiable claims. Check scope without inventing sources.',
  },
  {
    id: 'sources',
    titlePt: 'Fontes e atribuições',
    titleEn: 'Sources and attribution',
    descPt: 'Cruze citações com referências disponíveis. Declare o que exige verificação externa.',
    descEn: 'Match citations to available references. Flag external checks.',
  },
  {
    id: 'methodology',
    titlePt: 'Método e reprodução',
    titleEn: 'Method and reproducibility',
    descPt: 'Verifique condições, etapas, exceções e se o resultado pode ser reproduzido.',
    descEn: 'Check conditions, steps, exceptions and reproducibility.',
  },
  {
    id: 'examples',
    titlePt: 'Exemplos e transferência',
    titleEn: 'Examples and transfer',
    descPt: 'Teste se o exemplo demonstra a ideia e onde deixa de valer.',
    descEn: 'Test whether examples demonstrate the idea and where they break down.',
  },
  {
    id: 'perspective',
    titlePt: 'Memória e perspectiva',
    titleEn: 'Memory and perspective',
    descPt: 'Separe lembrança, interpretação e fato documentado. Respeite as incertezas do relato.',
    descEn: 'Separate recollection, interpretation and documented facts. Respect uncertainty.',
  },
  {
    id: 'contribution',
    titlePt: 'Contribuição e contrapontos',
    titleEn: 'Contribution and counterpoints',
    descPt: 'Identifique contribuição própria, alternativas e limites da tese.',
    descEn: 'Identify original contributions, alternatives and limits.',
  },
  {
    id: 'collection',
    collectionOnly: true,
    titlePt: 'Coerência entre Volumes (Coleção)',
    titleEn: 'Cross-Book Consistency (Collection)',
    descPt: 'Compara definições, conceitos e práticas entre este volume e os demais da coleção.',
    descEn: 'Cross-checks definitions, concepts, and practices across every volume in the collection.',
  },
] as const
