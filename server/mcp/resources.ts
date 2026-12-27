import { markdownFootnoteGuide } from '@ghost/engine'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'

const FORMATTING_GUIDE = `# Ghost Writer (Ateliê de Livros) — Guia Editorial para Agentes

## Fluxo recomendado
1. Liste os livros com \`gw_list_books\`.
2. Leia o índice e os metadados com \`gw_get_book_overview\` (nunca tente ler todos os capítulos de uma vez).
3. Leia apenas o capítulo alvo com \`gw_get_chapter\`.
4. Para edições pontuais em capítulos longos, prefira \`gw_mutate_chapter\` (\`action: "replace"\`). Use \`gw_mutate_chapter\` (\`action: "save"\`) apenas para reescritas completas ou criação de novos capítulos.
5. Consulte personagens (\`gw_get_characters\`), base de conhecimento (\`gw_list_knowledge_files\`, \`gw_read_knowledge_file\`, \`gw_search_knowledge\`), anotações (\`gw_get_tags\`), plano de ilustrações (\`gw_get_illustrations\`) e imagens disponíveis (\`gw_list_images\`) antes de alterar continuidade visual ou narrativa.
6. Para salvar novas ilustrações ou retratos 3×4 de personagens, use \`gw_mutate_illustration\` (\`action: "save_image"\`, \`kind: "assets"\` ou \`"references"\`) e vincule \`avatarImage\` / \`referenceImages\` via \`gw_mutate_entity\` (\`target: "character"\`, \`action: "upsert"\`).

## Seções pré-textuais, textuais, pós-textuais e convite
Ao criar seções com \`gw_mutate_chapter\` (\`action: "save"\`), use os tipos estruturais padronizados (\`kind\`) e/ou \`preset\`:
- **Pré-textual (\`frontmatter\`, \`cover\`, \`toc\`):** \`capa\`, \`folha-rosto\`, \`dedicatoria\`, \`epigrafe\`, \`agradecimentos\`, \`prefacio\`, \`sumario\`
- **Textual (\`chapter\`):** \`capitulo\`
- **Pós-textual (\`backmatter\`):** \`posfacio\`, \`notas\`, \`glossario\`, \`bibliografia\`, \`sobre-autor\`, \`colofao\` (Ficha Técnica / Expediente)
- **Convite / Divulgação (\`promo\`):** \`convite\` — páginas soltas opcionais ao final do PDF (sem número de página e fora do Sumário, ligáveis/desligáveis por página com \`promoEnabled\`, ideais para amostras parciais).
- Use \`hideChrome: true\` para seções sem cabeçalho/numeração no PDF (ex: capa, dedicatória, epígrafe, agradecimentos, ficha técnica, convite).

${markdownFootnoteGuide}

## Sintaxe Markdown suportada (Leitor Web + PDF A5)
- **Parágrafos vs. quebras de linha (Importante):**
  - Use **linha em branco (\`\\n\\n\`, 2 Enters)** entre parágrafos normais de prosa e entre itens longos numerados (cada bloco vira um \`<p>\` separado com espaçamento/recuo editorial).
  - Use **quebra simples (\`\\n\`, 1 Enter)** apenas quando quiser linhas coladas dentro do mesmo bloco (\`<br />\`), como em poesia/estrofes, assinaturas de cartas, dedicatórias ou listas curtas.
- Títulos: \`#\`, \`##\`, \`###\`
- Separador de cena: \`---\`
- Ênfase inline: \`*itálico*\`, \`**negrito**\`, \`***negrito itálico***\`
- Citação / Epígrafe: \`> Texto da citação\`
- Lista: \`- Item\` ou \`* Item\`
- Alinhamento de texto no início do bloco: \`[left]\`, \`[center]\`, \`[right]\` (ou \`[esquerda]\`, \`[centralizado]\`, \`[direita]\`)

## Sintaxe de imagens (e quando usar cada modo)
- **Centralizada / linha inteira (padrão):** \`![Legenda](assets/arquivo.webp)\` (ou \`|media\`, \`|grande\`) — ideal para cenas panorâmicas, mapas ou momentos-chave que merecem destaque sozinhos.
- **Lateral com texto fluindo ao lado e continuando embaixo (wrap editorial):**
  - \`![Legenda|esquerda,pequena](assets/arquivo.webp)\`
  - \`![Legenda|direita,media](assets/arquivo.webp)\`
  - *Regra:* coloque a linha da imagem separada por \`\\n\\n\` **imediatamente antes** de um parágrafo de prosa. O texto flui ao lado da ilustração e continua automaticamente em largura total abaixo dela assim que ultrapassa sua altura. Use para retratos, detalhes, objetos ou diagramas que dialogam com a narrativa.
- **Abertura de capítulo:** \`![Legenda|abertura](assets/arquivo.webp)\` — cabeçalho visual no início do capítulo.
- **Página inteira dedicada:** \`![Legenda|pagina-inteira](assets/arquivo.webp)\` — ocupa uma folha A5 inteira sem texto ao lado.
- **Tamanhos aceitos:** \`pequena\` (\`sm\`), \`media\` (\`md\`), \`grande\` (\`lg\`) — ou **medidas customizadas** em percentual (\`45%\`), centímetros (\`4.2cm\`) ou pixels (\`260px\`), ex.: \`![Legenda|esquerda,4.2cm](assets/arquivo.webp)\`.
- **Blocos editoriais avançados (editor + prévia + PDF):**
  - **Callout (bloco de destaque):** use \`:::callout[info]\`, \`:::callout[tip]\`, \`:::callout[warning]\` ou \`:::callout[danger]\`, seguido do conteúdo Markdown e fechado com \`:::\` em linha própria.
  - **Destaque inline:** \`==trecho destacado==\` (renderizado suavemente no editor e preservado no Markdown).
  - **Títulos:** \`#\` até \`#####\` (H1–H5), listas, checklists (\`- [ ]\` / \`- [x]\`), tabelas GFM e blocos de código com linguagem (\`\`\`ts).
- **Estilo visual global do livro (\`gw_mutate_book (target: "layout")\`):** você pode configurar tipografia (\`fontFamily\`: \`newsreader\` | \`eb-garamond\` | \`lora\` | \`merriweather\` | \`inter\`, \`fontSize\`, \`lineHeight\`, \`paragraphGap\`, \`firstLineIndent\`, \`textAlign\`: \`justify\` | \`left\`, \`hyphenation\`: \`true\` | \`false\`, \`paperColor\`: hex do papel na prévia e no PDF) e filtros não-destrutivos para todas as ilustrações (prévia + PDF): \`mode\` (\`none\` | \`duotone\` | \`grayscale\`), \`preset\` (\`ink-paper\`, \`classic-sepia\`, \`burgundy-ivory\`, \`night-indigo\`, \`moss-parchment\`, \`antique-gold\`), \`shadowColor\`, \`highlightColor\`, \`matchPaperHighlight\`, \`intensity\`, \`contrast\`, \`blendWithPaper\`, \`border\` (\`none\` | \`thin\` | \`double\`), \`corners\` (\`sharp\` | \`subtle\`), \`showCaptions\` (mostrar/ocultar legendas) e \`applyToCover\`.

## Consistência Visual (Obrigatório antes de gerar imagens)
1. **Sempre consulte as referências existentes primeiro:** antes de gerar qualquer ilustração de cena, capa ou retrato, leia \`gw_get_characters\` (especialmente \`physicalTraits\`, \`visualStyle\`, \`avatarImage\` e \`referenceImages\`), \`gw_get_illustrations\` e \`gw_list_images\`.
2. **Use as imagens de referência no gerador:** passe \`avatarImage\` / \`referenceImages\` dos personagens e cenários presentes na cena para o seu gerador de imagens, mantendo traços físicos, paleta, vestimentas e objetos característicos consistentes ao longo de todo o livro e da coleção.
3. **Atualize o plano e as fichas:** ao salvar uma nova imagem com \`gw_mutate_illustration\` (\`action: "save_image"\`), vincule-a em \`gw_mutate_illustration\` (\`action: "upsert"\`, \`assetFile\` / \`referenceImages\`) ou \`gw_mutate_entity\` (\`target: "character"\`, \`action: "upsert"\`, \`avatarImage\` / \`referenceImages\`).
`

const AUDITING_GUIDE = `# Ghost Writer — Protocolo Editorial de Auditoria & Fios Invisíveis

Leia este protocolo ANTES de executar qualquer auditoria estrutural, de coerência, continuidade, elenco, linha do tempo, voz ou coleção.

## Regras de Ouro (obrigatórias em todos os passes)
1. **Auditoria é somente leitura no manuscrito:** NUNCA edite arquivos \`.md\` (\`gw_mutate_chapter\`) durante uma auditoria, a menos que o autor peça explicitamente para corrigir depois. Grave achados apenas via \`gw_mutate_thread\` (\`target: "thread" | "canon" | "issue"\`, \`action: "upsert"\`).
2. **Evidência obrigatória (zero alucinação):** Todo alerta em \`gw_mutate_thread\` (\`target: "issue"\`, \`action: "upsert"\`) precisa citar os \`chapterId\` exatos em \`locations\` e um trecho curto (\`quote\`) realmente presente no texto. Nunca invente contradições sem prova textual.
3. **Sem duplicatas & respeite decisões do autor:** Leia \`gw_get_threads\` antes de registrar qualquer item.
   - Se já existe um fio/fato/alerta equivalente, atualize passando o mesmo \`id\` em vez de duplicar.
   - Se um alerta já está marcado pelo autor como \`status: "intentional"\`, **NÃO reabra** nem reporte de novo.
4. **Severidade calibrada:**
   - \`inconsistency\`: contradição factual objetiva verificada entre dois trechos ou contra uma regra/ficha estabelecida.
   - \`warning\`: ponta solta provável, ausência longa sem explicação, quebra perceptível de ritmo ou possível desvio de voz.
   - \`suggestion\`: oportunidade editorial leve de lapidação (nunca force reescrita da identidade do autor).
5. **Escopo Livro vs. Coleção:**
   - Use \`scope: "book"\` (padrão) para fios, fatos e alertas restritos a este livro.
   - Use \`scope: "collection"\` quando o fio, fato canônico ou contradição atravessa múltiplos livros da coleção (e \`status: "ongoing"\` em \`gw_mutate_thread\` com \`target: "thread"\` para fios intencionalmente mantidos em aberto para continuar em outros livros).
6. **Sugestão prática obrigatória em TODO alerta e síntese na auditoria:**
   - Em **toda** chamada de \`gw_mutate_thread\` (\`target: "issue"\`, \`action: "upsert"\`), preencha **OBRIGATORIAMENTE** o campo \`suggestion\` com uma ação concreta do que o autor pode fazer para resolver ou lapidar o ponto.
   - Informe **OBRIGATORIAMENTE** \`auditPassId\` (ex.: \`loose_threads\`, \`continuity\`, \`characters\`, \`timeline\`, \`voice\`, \`collection\`, \`full\`) em **todas** as chamadas de \`gw_mutate_thread\` (\`target: "thread" | "canon" | "issue"\`).
   - Ao concluir qualquer passe, chame \`gw_mutate_thread (target: "audit_run")\` informando \`passId\`, \`summary\` (obrigatório: plano de ação priorizado) e \`issuesReported\`.

## Regra por Tipo de Livro (\`bookKind\`)
- **\`fiction\` (padrão):** Fios = tramas, arcos, mistérios; Cânone = regras e fatos do universo; Elenco = personagens (\`entityKind: "character"\`).
- **\`nonfiction\` (Não-Ficção / Técnico / Guia / Ensaio):** Fios = teses, argumentos e pilares (\`theme\` / \`plot\`); Cânone = definições, princípios e terminologia (\`thesis\`, \`principle\`, \`terminology\`); Entidades (\`gw_mutate_entity\` com \`target: "concept"\`, \`action: "upsert"\`) = **respeite a taxonomia estruturante em \`nonfictionTaxonomy\`** retornada por \`gw_get_book_overview\` (tipos padrão configuráveis como \`concept\`, \`practice\`, \`case_study\`, \`framework\`, \`reference\`, \`myth\` ou tipos customizados definidos com o autor, além dos \`verificationCriteria\` extras da obra). Se o livro ainda não personalizou \`nonfictionTaxonomy\`, proponha junto com o autor e salve via \`gw_mutate_book (target: "taxonomy")\`. NUNCA cadastre nomes próprios descartáveis de exemplos de um parágrafo (ex.: "Joaquim", "Marina") como \`case_study\` — para exemplos pontuais use marcações em \`gw_mutate_tags\` (\`target: "mark"\`, \`action: "add"\`, categoria \`Caso / Exemplo\`). Nunca cobre "ausência contínua" de casos pontuais em não-ficção.
  - **Análise Vetorial Determinística (Não-Ficção):** antes de concluir qualquer auditoria de Não-Ficção, chame \`gw_vector_analysis\` (com \`sync: true\` se \`staleCount > 0\`) para obter \`conceptCoverage\`, \`uncoveredConcepts\` (conceitos cadastrados sem afinidade em nenhum capítulo) e \`redundancies\` (pares de capítulos com sobreposição ≥ 80%). Use \`gw_semantic_search\` quando precisar localizar onde uma ideia ou argumento aparece sem depender de palavras exatas.

### Limpeza de Livros Migrados para Não-Ficção
Se um livro de \`nonfiction\` ainda tiver fichas ou alertas antigos criados no modelo de ficção:
1. Consulte \`gw_get_illustrations\` antes de remover qualquer ID de \`characters.json\`, para não quebrar \`characterIds\` de ilustrações já vinculadas.
2. Classifique itens válidos com \`entityKind\` (\`"concept"\`, \`"practice"\` ou \`"case_study"\`) e preencha \`definition\`, \`applicationSteps\`, \`commonPitfalls\`, \`introducedInChapterId\`, \`caseSensitive: false\` e \`aliases\` curtos via \`gw_mutate_entity\` (\`target: "concept"\`, \`action: "upsert"\`).
3. Remova nomes próprios avulsos de exemplos pontuais e fichas obsoletas/duplicadas que não estejam vinculadas a ilustrações usando \`gw_mutate_entity\` (\`target: "character"\`, \`action: "delete"\`).
4. Atualize alertas antigos sem \`suggestion\` passando o mesmo \`id\` em \`gw_mutate_thread\` (\`target: "issue"\`, \`action: "upsert"\`) ou marque alertas de ficção sem sentido — ex.: "personagem ausente" em caso pontual — como \`status: "resolved"\` via \`gw_mutate_thread\` (\`target: "issue"\`, \`action: "update_status"\`).

## Os 6 Passes Especializados (execute um foco por vez)

### 1. Fios & Pontas Soltas (\`loose_threads\`)
- Leia \`gw_get_book_overview\`, \`gw_get_threads\` e os capítulos textuais em ordem com \`gw_get_chapter\`.
- Identifique tramas (\`plot\`), arcos de personagem (\`character_arc\`), mistérios (\`mystery\`), temas (\`theme\`) e objetos/pistas (\`object\`).
- Para cada fio, registre via \`gw_mutate_thread\` (\`target: "thread"\`, \`action: "upsert"\`) com seus \`beats\` ordenados (\`planted\` → \`developed\` → \`twist\` → \`resolved\`).
- Para qualquer promessa plantada e abandonada sem fechamento, reporte em \`gw_mutate_thread\` (\`target: "issue"\`, \`action: "upsert"\`) com \`category: "loose_thread"\`.

### 2. Continuidade & Cânone (\`continuity\`)
- Leia \`gw_get_book_overview\`, \`gw_get_threads\` e os capítulos em ordem.
- Extraia fatos objetivos estabelecidos no texto (geografia, leis do mundo, objetos, traços físicos, relações — ou em não-ficção: \`thesis\`, \`principle\`, \`evidence\`, \`case_study\`, \`terminology\`) via \`gw_mutate_thread\` (\`target: "canon"\`, \`action: "upsert"\`, informando \`sourceChapterId\`, e sempre que aplicável \`relatedCharacterIds\`, \`relatedThreadIds\`, \`tags\` e \`sourceRef\`).
- Confronte cada capítulo novo contra o cânone e capítulos anteriores; reporte contradições com \`category: "continuity"\` ou \`"world_rule"\` listando os dois \`locations\` em conflito.

### 3. Elenco & Comportamento (\`characters\`)
- Leia \`gw_get_characters\` (incluindo elenco compartilhado da coleção), \`gw_list_knowledge_files\` / \`gw_search_knowledge\`, \`gw_get_book_overview\` e os capítulos.
- Verifique se ações, falas, aparência física (\`physicalTraits\`), voz (\`voiceNotes\`), frases (\`quotes\`) e papel de cada personagem condizem com sua ficha.
- Reporte quebras de coerência psicológica, confusão de nomes/papéis ou ausências longas inexplicadas com \`category: "character"\`.
- Registre arcos principais via \`gw_mutate_thread\` (\`target: "thread"\`, \`action: "upsert"\`, \`kind: "character_arc"\`).

### 4. Linha do Tempo & Ritmo (\`timeline\`)
- Rastreie marcadores explícitos e implícitos de tempo (dias, noites, estações, deslocamentos, idades, ordem causal).
- Reporte impossibilidades cronológicas, saltos sem transição ou quedas severas de ritmo com \`category: "timeline"\`.

### 5. Tom Narrativo & Identidade (\`voice\`)
- Leia \`agentContext\` em \`gw_get_book_overview\` (gênero, público, voz narrativa, restrições) e \`gw_get_tags\`.
- Aponte apenas desvios concretos de registro, tom ou estilo que conflitem com a voz declarada pelo autor (\`category: "voice"\`). Preserve sempre a identidade autoral.

### 6. Travessia entre Livros (\`collection\`)
- Consulte \`gw_get_collection_overview\`, \`gw_get_collection_characters\`, \`gw_get_threads\` e \`gw_search_collection\`.
- Verifique se fatos, personagens compartilhados e fios abertos em volumes anteriores são respeitados neste livro.
- Registre arcos e fatos multi-livro com \`scope: "collection"\` e conflitos entre livros com \`scope: "collection"\`.
`

const WRITING_REVIEW_GUIDE = `# Ghost Writer — Protocolo de Revisão de Escrita & Subagentes

Leia este protocolo ANTES de executar revisões de prosa, fluidez, saltos lógicos, redundância, ritmo ou copidesque.

## Diferença para Auditoria Estrutural
- **Auditoria Estrutural (\`gw://guide/auditing\`):** olha a arquitetura da obra (fios, cânone, personagens/conceitos, linha do tempo, voz).
- **Revisão de Escrita (\`gw://guide/writing-review\`):** olha a **qualidade do texto parágrafo a parágrafo** — como um editor/revisor profissional de ghost writing.

## Regras de Ouro dos Revisores de Escrita
1. **Somente leitura no manuscrito por padrão:** NUNCA altere arquivos \`.md\` sem pedido explícito do autor. Registre achados via \`gw_mutate_thread\` (\`target: "issue"\`, \`action: "upsert"\`) com \`chapterId\`, \`quote\` exata presente no capítulo e uma \`suggestion\` concreta (ex.: frase-ponte sugerida, corte ou reescrita pontual).
2. **Preserve a voz do autor:** corrija saltos lógicos, vícios e ruídos sem pasteurizar o estilo pessoal declarado em \`agentContext\`.
3. **Sem excesso nem perfeccionismo mecânico:** não exija que todo parágrafo tenha conectivo artificial ("além disso", "portanto"); sinalize apenas quando houver **salto lógico real** ou quebra de compreensão.
4. **Rastreabilidade obrigatória:** informe \`auditPassId\` (\`prose_flow\`, \`redundancy_conciseness\`, \`clarity_rhythm\`, \`style_grammar\` ou \`writing_full\`) em todo alerta (\`gw_mutate_thread\` com \`target: "issue"\`) e finalize com \`gw_mutate_thread (target: "audit_run")\`.

## Como Orquestrar com Subagentes (\`gw_mutate_subtask (action: "spawn")\`)
Quando o autor pedir uma revisão de escrita completa (ou multi-capítulo):
1. Leia \`gw_get_book_overview\` (incluindo \`agentContext\`) e \`gw_get_threads\` (para não repetir alertas já existentes ou \`intentional\`).
2. Atue como **Editor-Chefe** e dispare os revisores especialistas em paralelo via \`gw_mutate_subtask (action: "spawn")\` (1 sub-task por lente abaixo, passando \`bookId\`, \`threadId\` e instruções para consultar \`gw://guide/writing-review\`):
   - **Revisor de Continuidade & Saltos Lógicos (\`prose_flow\`)**
   - **Revisor de Redundância & Enxugamento (\`redundancy_conciseness\`)**
   - **Revisor de Clareza & Ritmo (\`clarity_rhythm\`)**
   - **Revisor de Copidesque & Ortografia (\`style_grammar\`)**
3. Se o autor pedir para aplicar correções depois de aprovar, use \`gw_mutate_chapter\` (\`action: "replace"\`) com precisão.

## As 4 Lentes de Revisão de Escrita

### 1. Continuidade de Prosa & Saltos Lógicos (\`prose_flow\`)
- Leia cada capítulo em sequência parágrafo a parágrafo **e compare as bordas entre capítulos vizinhos** (final do capítulo \`N-1\` → abertura do capítulo \`N\` → fechamento/gancho para o capítulo \`N+1\`).
- Verifique a **costura lógica** entre um parágrafo e o seguinte, entre exemplos e teoria, entre seções/subtítulos e na passagem de um capítulo para o outro.
- **Exemplo clássico de salto lógico:** o parágrafo A fecha falando de *"manual de truques verbais vs. linguagem de vida"* e o parágrafo B começa abruptamente com *"Podemos olhar para a CNV sob dois aspectos complementares"*, sem ponte explicando como esses dois aspectos nascem da visão de linguagem de vida.
- Para cada salto (interno ou entre capítulos): reporte em \`gw_mutate_thread\` (\`target: "issue"\`, \`action: "upsert"\`, \`category: "timeline"\` ou \`"continuity"\`, \`severity: "warning"\` ou \`"suggestion"\`, \`auditPassId: "prose_flow"\`) com \`quote\` do parágrafo de chegada e uma \`suggestion\` com 1–2 opções de frase-ponte.

### 2. Redundância, Repetição & Enxugamento (\`redundancy_conciseness\`)
- Em Não-Ficção, rode \`gw_vector_analysis\` primeiro para checar \`redundancies\` (pares de capítulos ≥ 80%).
- Identifique ideias explicadas duas vezes dentro do mesmo capítulo ou entre capítulos sem ganho didático, além de rodeios e enchimento.
- Reporte com \`auditPassId: "redundancy_conciseness"\` sugerindo o que cortar, fundir ou referenciar.

### 3. Clareza, Ritmo & Fluidez (\`clarity_rhythm\`)
- Detecte parágrafos-muralha densos sem respiro, frases longas/ambíguas que exigem releitura, excesso de abstração sem ancoragem concreta e quebras bruscas de ritmo.
- Reporte com \`auditPassId: "clarity_rhythm"\` indicando como quebrar, simplificar ou dar fôlego ao trecho.

### 4. Copidesque, Ortografia & Padrão Editorial (\`style_grammar\`)
- Verifique erros objetivos de ortografia, acentuação, pontuação, concordância, crase, aspas, travessões (\`—\`) e consistência de termos/maiúsculas.
- Reporte com \`auditPassId: "style_grammar"\` e correção exata em \`suggestion\`.
`

const BOOK_CREATION_PLAYBOOK = `# Ghost Writer — Playbook de Criação Guiada (Ficção & Não-Ficção)

Use este playbook quando o autor quiser começar ou estruturar um livro do zero.
**Regra de ouro:** conduza uma **entrevista leve, uma estação por vez** (nunca despeje 20 perguntas nem crie todos os capítulos sem aprovação).

## Estação 1 — Descoberta & Briefing (comum a todos os livros)
Faça 4 perguntas curtas ao autor:
1. Qual é a ideia-semente (ou o problema central que o livro resolve)?
2. É **Ficção** (história, romance, fábula, série) ou **Não-Ficção** (guia, técnico, ensaio, negócios, método)?
3. Quem é o leitor ideal e qual tom/voz narrativa combina com a obra?
4. É livro único ou parte de uma coleção?

Com as respostas, salve \`agentContext\` via \`gw_mutate_book (target: "agent_context")\` e crie \`conhecimento/briefing.md\` via \`gw_mutate_knowledge\` (\`action: "save"\`).

## Estação 2 — Núcleo do Livro (ramifica pelo tipo)

### Se for Ficção (História)
- **Universo & Regras:** cenário, época e leis do mundo → \`conhecimento/universo.md\` + fatos objetivos em \`gw_mutate_thread\` (\`target: "canon"\`, \`action: "upsert"\`).
- **Elenco:** protagonista, oposição/antagonista e aliados → \`gw_mutate_entity\` (\`target: "character"\`, \`action: "upsert"\`: nome, papel, \`backstory\`, \`motivations\`, \`arc\`, \`voiceNotes\`, \`physicalTraits\`).
- **Fios Iniciais:** trama central, arcos de personagem e mistérios → \`gw_mutate_thread\` (\`target: "thread"\`, \`action: "upsert"\`).

### Se for Não-Ficção (Ensaio, Técnico, Negócios, Guia/Método)
- **Taxonomia Estruturante (\`gw_mutate_book (target: "taxonomy")\`):** defina junto com o autor quais tipos de ficha padrão ficam ativos (\`concept\`, \`practice\`, \`case_study\`, \`framework\`, \`reference\`, \`myth\`), se vale adicionar algum tipo customizado e quais \`verificationCriteria\` extras importam para esta obra.
- **Tese & Promessa:** o que o leitor transforma do início ao fim → \`conhecimento/tese-e-estrutura.md\`.
- **Princípios & Definições Imutáveis:** registre conceitos-chave e regras do método em \`gw_mutate_thread\` (\`target: "canon"\`, \`action: "upsert"\`) (assim a auditoria garante que nenhum capítulo contradiz outro).
- **Pilares / Argumentos / Casos:** registre grandes linhas de raciocínio em \`gw_mutate_thread\` (\`target: "thread"\`, \`action: "upsert"\`, \`kind: "theme"\` ou \`"plot"\`, usando \`status: "ongoing"\` se continuar em outro livro da coleção).

## Estação 3 — Escaleta / Mapa de Capítulos
- Proponha a estrutura de **Partes** e **Capítulos** (na ficção: conflito e fios de cada capítulo; na não-ficção: tese do capítulo, pontos-chave e exemplos/práticas).
- Só crie os capítulos (\`gw_mutate_book (target: "part", action: "upsert")\` + \`gw_mutate_chapter\` com \`action: "save"\`, \`status: "ideia"\`) após o autor aprovar a escaleta.

## Estação 4 — Escrita & Lapidação
- Trabalhe capítulo a capítulo com \`gw_get_chapter\` e \`gw_mutate_chapter\` (\`action: "replace"\`), sempre consultando \`conhecimento/\`, \`agentContext\`, os fios previstos para aquele capítulo e as bordas dos capítulos vizinhos (final do anterior e início do próximo) para manter costura parágrafo a parágrafo e transição entre capítulos.
`

export function registerEditorialResources(server: McpServer): void {
  server.registerResource(
    'formatting-guide',
    'gw://guide/formatting',
    {
      title: 'Ghost Writer Formatting & Workflow Guide',
      description:
        'Manual de sintaxe Markdown editorial (notas de rodapé, alinhamento, imagens ao lado do texto, citações) e boas práticas para agentes.',
      mimeType: 'text/markdown',
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'text/markdown',
          text: FORMATTING_GUIDE,
        },
      ],
    }),
  )

  server.registerResource(
    'auditing-guide',
    'gw://guide/auditing',
    {
      title: 'Ghost Writer Structural & Coherence Auditing Protocol',
      description:
        'Protocolo editorial detalhado para os 6 passes especializados de auditoria (regras de ouro, evidência obrigatória, respeito a alertas intentional e checklist por lente).',
      mimeType: 'text/markdown',
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'text/markdown',
          text: AUDITING_GUIDE,
        },
      ],
    }),
  )

  server.registerResource(
    'writing-review-guide',
    'gw://guide/writing-review',
    {
      title: 'Ghost Writer Writing Review & Subagent Orchestration Guide',
      description:
        'Protocolo para revisores profissionais de escrita (continuidade/saltos lógicos, redundância, clareza/ritmo e copidesque) com disparo paralelo via gw_mutate_subtask (action: "spawn").',
      mimeType: 'text/markdown',
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'text/markdown',
          text: WRITING_REVIEW_GUIDE,
        },
      ],
    }),
  )

  server.registerResource(
    'book-creation-playbook',
    'gw://guide/book-creation',
    {
      title: 'Ghost Writer Guided Book Creation Playbook',
      description:
        'Playbook passo a passo para iniciar e estruturar livros do zero (Ficção e Não-Ficção) via entrevista guiada.',
      mimeType: 'text/markdown',
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'text/markdown',
          text: BOOK_CREATION_PLAYBOOK,
        },
      ],
    }),
  )
}
