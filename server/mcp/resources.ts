import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'

const FORMATTING_GUIDE = `# Ghost Writer (Ateliê de Livros) — Guia Editorial para Agentes

## Fluxo recomendado
1. Liste os livros com \`gw_list_books\`.
2. Leia o índice e os metadados com \`gw_get_book_overview\` (nunca tente ler todos os capítulos de uma vez).
3. Leia apenas o capítulo alvo com \`gw_get_chapter\`.
4. Para edições pontuais em capítulos longos, prefira \`gw_replace_in_chapter\`. Use \`gw_save_chapter\` apenas para reescritas completas ou criação de novos capítulos.
5. Consulte personagens (\`gw_get_characters\`), anotações (\`gw_get_tags\`), plano de ilustrações (\`gw_get_illustrations\`) e imagens disponíveis (\`gw_list_images\`) antes de alterar continuidade visual ou narrativa.

## Seções pré-textuais, textuais e pós-textuais
Ao criar seções com \`gw_save_chapter\`, use os tipos estruturais padronizados (\`kind\`) e/ou \`preset\`:
- **Pré-textual (\`frontmatter\`, \`cover\`, \`toc\`):** \`capa\`, \`folha-rosto\`, \`dedicatoria\`, \`epigrafe\`, \`agradecimentos\`, \`prefacio\`, \`sumario\`
- **Textual (\`chapter\`):** \`capitulo\`
- **Pós-textual (\`backmatter\`):** \`posfacio\`, \`notas\`, \`glossario\`, \`bibliografia\`, \`sobre-autor\`, \`colofao\`
- Use \`hideChrome: true\` para seções sem cabeçalho/numeração no PDF (ex: capa, dedicatória, epígrafe, agradecimentos, colofão).

## Sintaxe Markdown suportada (Leitor Web + PDF A5)
- Títulos: \`#\`, \`##\`, \`###\`
- Separador de cena: \`---\`
- Ênfase inline: \`*itálico*\`, \`**negrito**\`, \`***negrito itálico***\`
- Citação / Epígrafe: \`> Texto da citação\`
- Lista: \`- Item\` ou \`* Item\`
- Alinhamento de texto no início do bloco: \`[left]\`, \`[center]\`, \`[right]\` (ou \`[esquerda]\`, \`[centralizado]\`, \`[direita]\`)

## Sintaxe de imagens
- Padrão centralizado: \`![Legenda](assets/arquivo.webp)\`
- Ao lado do texto (agrupado com o parágrafo seguinte):
  - \`![Legenda|esquerda,pequena](assets/arquivo.webp)\`
  - \`![Legenda|direita,media](assets/arquivo.webp)\`
- Abertura ou página inteira:
  - \`![Legenda|abertura](assets/arquivo.webp)\`
  - \`![Legenda|pagina-inteira](assets/arquivo.webp)\`
- Tamanhos finitos aceitos: \`pequena\` (\`sm\`), \`media\` (\`md\`), \`grande\` (\`lg\`).
`

export function registerEditorialResources(server: McpServer): void {
  server.registerResource(
    'formatting-guide',
    'gw://guide/formatting',
    {
      title: 'Ghost Writer Formatting & Workflow Guide',
      description:
        'Manual de sintaxe Markdown editorial (alinhamento, imagens ao lado do texto, citações) e boas práticas para agentes.',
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
}
