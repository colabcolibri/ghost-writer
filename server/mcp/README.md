# Ghost Writer MCP Server (Streamable HTTP em `127.0.0.1`)

Servidor MCP local sem autenticação para agentes de IA lerem e editarem livros em `books/` com segurança (bind estrito em `127.0.0.1`, validação de origem local, schemas `zod` e reutilização da camada `server/core/book-service.ts`).

## Como subir

- **Junto com o Studio (`pnpm run dev`):** o endpoint `/mcp` já sobe automaticamente no próprio servidor do Vite (`http://127.0.0.1:5173/mcp`).
- **Servidor dedicado (`pnpm run mcp`):** sobe em `http://127.0.0.1:3044/mcp` (porta configurável via `MCP_PORT`).

## Configuração padrão MCP (`mcpServers`)

Sem path hardcoded — basta apontar para a URL local:

```json
{
  "mcpServers": {
    "ghost-writer": {
      "url": "http://127.0.0.1:3044/mcp"
    }
  }
}
```

*(Ou `"url": "http://127.0.0.1:5173/mcp"` se estiver usando diretamente a porta do `pnpm run dev`.)*
