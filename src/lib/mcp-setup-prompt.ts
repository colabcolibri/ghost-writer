export const MCP_CONFIG_SNIPPET = JSON.stringify(
  {
    mcpServers: {
      'ghost-writer': {
        command: 'node',
        args: ['/PATH/ghost-writer/server/mcp-server.ts', '--stdio', '--book', '<book-id>'],
      },
    },
  },
  null,
  2,
)

export function buildMcpSetupPrompt(locale: 'pt-BR' | 'en' = 'pt-BR') {
  const instructions =
    locale === 'en'
      ? 'Configure Ghost Writer in this local workspace only. Ask which book to connect and confirm the absolute server path. Replace both placeholders. Check gw_list_books for the selected book and its series. Do not configure global access.'
      : 'Configure o Ghost Writer apenas neste projeto local. Pergunte qual livro conectar e confirme o caminho absoluto do servidor. Substitua os dois campos do modelo. Confira em gw_list_books o livro escolhido e sua coleção. Não configure acesso global.'
  return instructions + '\n\n' + MCP_CONFIG_SNIPPET
}
