export function buildMcpSetupPrompt(
  mcpUrl: string,
  booksDir?: string,
  locale: 'pt-BR' | 'en' = 'pt-BR',
): string {
  if (locale === 'en') {
    const folderHint = booksDir ? `\nCurrent books folder: ${booksDir}` : ''
    return `I want to connect you to my local Ghost Writer MCP server.

Streamable HTTP Endpoint: ${mcpUrl}${folderHint}

Please follow these steps:
1. First, verify that you are running **locally on my computer** (not in a remote cloud VM). If you are in a remote environment, let me know right away so I can switch to a local session.
2. Check which AI client/IDE I am using (e.g. Antigravity at ~/.gemini/config/mcp_config.json, Cursor, Claude, or VS Code). If my client supports both global and workspace-level MCP configs, ask me which scope I prefer before editing.
3. Configure the "ghost-writer" server using Streamable HTTP:
   {
     "mcpServers": {
       "ghost-writer": {
         "url": "${mcpUrl}"
       }
     }
   }
   (If my client does not support Streamable HTTP via "url", let me know and configure the "stdio" fallback pointing to "node <ghost-writer-path>/server/mcp-server.ts --stdio".)
4. Validation:
   - If the MCP tools are already loaded in this session, test "gw_list_books" and read "gw://guide/formatting".
   - If my client only loads newly added MCP servers on a new conversation / reload (such as Antigravity or Claude Desktop), verify the JSON config was saved cleanly and tell me to open a new local conversation to test "gw_list_books".
5. Finally, explain clearly in plain words:
   - Where the configuration was saved.
   - What you can now do (collections & books, surgical chapter edits, translations with lang, resilient notes, cast, illustrations, and internal Git history/rollback) and remind me that Ghost Writer must be running on port 6010 (or via Barão Launcher).`
  }

  const folderHint = booksDir ? `\nPasta atual dos livros: ${booksDir}` : ''

  return `Quero conectar você ao meu servidor MCP local do Ghost Writer (Ateliê de Livros).

Endpoint Streamable HTTP: ${mcpUrl}${folderHint}

Por favor, siga estes passos comigo:
1. Primeiro, confirme se você está rodando **localmente no meu computador** (e não em uma VM remota na nuvem). Se estiver em ambiente remoto, me avise logo para eu abrir uma sessão local.
2. Identifique qual cliente/IDE estou usando (ex.: Antigravity em ~/.gemini/config/mcp_config.json, Cursor, Claude ou VS Code). Se o cliente suportar configuração global e por pasta/workspace, me pergunte qual prefiro antes de editar.
3. Configure o servidor "ghost-writer" no formato Streamable HTTP:
   {
     "mcpServers": {
       "ghost-writer": {
         "url": "${mcpUrl}"
       }
     }
   }
   (Se o meu cliente não suportar Streamable HTTP via "url", me avise e configure o fallback "stdio" apontando para "node <pasta-do-ghost-writer>/server/mcp-server.ts --stdio".)
4. Validação:
   - Se as tools MCP já estiverem carregadas nesta sessão, teste "gw_list_books" e leia "gw://guide/formatting".
   - Se o meu cliente só carregar novos servidores MCP ao abrir uma nova conversa ou recarregar (como no Antigravity ou Claude Desktop), confirme que o JSON foi salvo corretamente e me oriente a abrir uma nova conversa local para testar "gw_list_books".
5. Ao final, me explique em linguagem simples:
   - Onde a configuração foi salva.
   - O que você consegue fazer a partir de agora (coleções e livros, edições cirúrgicas em capítulos, traduções com lang, notas, elenco, ilustrações e histórico Git com rollback) e lembre que o Ghost Writer precisa estar rodando na porta 6010 (ou via Barão Launcher).`
}
