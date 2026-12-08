export function buildMcpSetupPrompt(mcpUrl: string, booksDir?: string): string {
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
