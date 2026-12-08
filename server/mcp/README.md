# Ghost Writer MCP Server (Streamable HTTP em `127.0.0.1`)

Servidor MCP local sem autenticação para agentes de IA lerem e editarem livros em `books/` com segurança (bind estrito em `127.0.0.1`, validação de origem local, schemas `zod` e reutilização da camada `server/core/book-service.ts`).

## Como subir

- **Junto com o Studio (`pnpm run dev`):** sobe na porta **6010** (`http://127.0.0.1:6010`), já expondo o endpoint MCP em `http://127.0.0.1:6010/mcp`.
- **Servidor MCP standalone (`pnpm run mcp`):** sobe em `http://127.0.0.1:6011/mcp` (porta configurável via `MCP_PORT`).

## Configuração padrão MCP (`mcpServers`)

```json
{
  "mcpServers": {
    "ghost-writer": {
      "url": "http://127.0.0.1:6010/mcp"
    }
  }
}
```

*(Se preferir rodar apenas o servidor MCP sem o Studio, use `"url": "http://127.0.0.1:6011/mcp"`.)*
