export function buildMcpSetupPrompt(
  mcpUrl: string,
  booksDir?: string,
  locale: 'pt-BR' | 'en' = 'pt-BR',
): string {
  if (locale === 'en') {
    const folderHint = booksDir ? `\nCurrent books folder: ${booksDir}` : ''
    return `I want to connect you to my local Ghost Writer MCP server.

Streamable HTTP Endpoint: ${mcpUrl}${folderHint}

Please guide me through these steps:
1. Before editing any file, ask me whether I prefer to install this MCP **globally** (for all projects) or **only in this specific folder/workspace** (when supported by my AI client, such as .cursor/mcp.json or .vscode/mcp.json).
2. Detect which AI client/IDE I am using and configure the "ghost-writer" server using Streamable HTTP:
   {
     "mcpServers": {
       "ghost-writer": {
         "url": "${mcpUrl}"
       }
     }
   }
   (If my client does not support Streamable HTTP via "url", let me know and configure the "stdio" fallback pointing to "node <ghost-writer-path>/server/mcp-server.ts --stdio".)
3. Validate the connection by calling "gw_list_books" and reading "gw://guide/formatting".
4. Finally, explain clearly:
   - Where the configuration was saved (global or local).
   - Whether validation succeeded and which books/folder were found.
   - What you can now do (read/edit chapters, translate with lang, create frontmatter/backmatter sections, manage characters and illustrations) and remind me that the Studio must be running on port 6010 (or via Barão Launcher).`
  }

  const folderHint = booksDir ? `\nPasta atual dos livros: ${booksDir}` : ''

  return `Quero conectar você ao meu servidor MCP local do Ghost Writer (Ateliê de Livros).

Endpoint Streamable HTTP: ${mcpUrl}${folderHint}

Por favor, siga estes passos comigo:
1. Antes de alterar qualquer arquivo, me pergunte se eu prefiro configurar este MCP **globalmente** (para todos os meus projetos) ou **apenas nesta pasta/projeto específico** (quando o meu cliente de IA suportar configuração por workspace, como .cursor/mcp.json ou .vscode/mcp.json).
2. Verifique qual cliente/IDE estou usando e configure o servidor "ghost-writer" usando o formato padrão Streamable HTTP:
   {
     "mcpServers": {
       "ghost-writer": {
         "url": "${mcpUrl}"
       }
     }
   }
   (Se o meu cliente não suportar Streamable HTTP via "url", me avise e configure o fallback "stdio" apontando para "node <pasta-do-ghost-writer>/server/mcp-server.ts --stdio".)
3. Valide a conexão testando a tool "gw_list_books" e lendo o resource "gw://guide/formatting".
4. Ao final, me explique em linguagem simples:
   - Onde a configuração foi salva (global ou local).
   - Se a validação funcionou e qual livro/pasta foi encontrado.
   - O que você consegue fazer a partir de agora (ler/editar capítulos, traduzir com lang, criar seções pré/pós-textuais, gerenciar personagens e ilustrações) e que o Studio precisa estar rodando na porta 6010 (ou via Barão Launcher).`
}
