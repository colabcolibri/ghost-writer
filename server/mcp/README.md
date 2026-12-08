# Ghost Writer MCP Server (`stdio` local)

Servidor MCP local sem autenticação para agentes de IA lerem e editarem livros em `books/` com segurança (sandbox estrito em `books/`, validação `zod` e reutilização da camada `server/core/book-service.ts`).

## Executar manualmente

```bash
pnpm run mcp
# ou
node /Users/sergiolucianojr/Code/atelie-livros/server/mcp-server.ts
```

## Configuração no cliente MCP (Antigravity, Claude Desktop, Cursor)

```json
{
  "mcpServers": {
    "ghost-writer": {
      "command": "node",
      "args": ["/Users/sergiolucianojr/Code/atelie-livros/server/mcp-server.ts"]
    }
  }
}
```
