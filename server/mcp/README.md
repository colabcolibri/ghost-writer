# Ghost Writer MCP Server (`Streamable HTTP` & `stdio`)

Servidor MCP local sem autenticação para agentes de IA lerem e editarem livros com segurança:
- Bind estrito em `127.0.0.1` + validação de origem local (proteção contra *DNS rebinding*, sem precisar de token).
- Sandbox de caminho estrito dentro da pasta de livros configurada (`books/` por padrão, ou `GW_BOOKS_DIR`).
- Escrita atômica e validação `zod` compartilhando a mesma camada de serviço (`server/core/book-service.ts`) do Studio.

---

## 1. Como subir o servidor

### Opção A — Junto com o Studio (`pnpm run dev`, recomendado)
O Studio sobe em `http://127.0.0.1:6010` e **já expõe o endpoint MCP automaticamente** em:
- `http://127.0.0.1:6010/mcp`

> **Dica:** você pode gerenciar esse serviço com 1 clique (start, stop, portas e logs) usando o **[Barão Launcher](https://github.com/colabcolibri/barao-launcher)**.

### Opção B — Servidor MCP standalone (`pnpm run mcp`)
Sobe apenas o servidor MCP (sem abrir o Studio) na porta `6011`:
- Endpoint MCP: `http://127.0.0.1:6011/mcp` (configurável via `MCP_PORT`)
- Healthcheck: `http://127.0.0.1:6011/health`

---

## 2. Como conectar no cliente MCP (Antigravity, Cursor, Claude, VS Code)

### Jeito mais fácil: cole este prompt na sua IA (ou copie direto em **Configurações** no Studio)

```text
Quero conectar você ao meu servidor MCP local do Ghost Writer (Ateliê de Livros).
Endpoint Streamable HTTP: http://127.0.0.1:6010/mcp

1. Confirme se você está rodando localmente no meu computador (se estiver em VM remota, me avise para abrir uma sessão local).
2. Configure o servidor "ghost-writer" em Streamable HTTP ("url": "http://127.0.0.1:6010/mcp") no arquivo MCP do meu cliente (ex.: ~/.gemini/config/mcp_config.json no Antigravity) — ou fallback --stdio se não suportar HTTP.
3. Se o cliente exigir nova conversa para carregar o MCP, confirme o arquivo salvo e me avise para abrir uma nova conversa e testar "gw_list_books".
4. Me explique onde salvou e o que você consegue fazer com meus livros e coleções.
```

### Modo padrão: Streamable HTTP (sem path hardcoded)

```json
{
  "mcpServers": {
    "ghost-writer": {
      "url": "http://127.0.0.1:6010/mcp"
    }
  }
}
```

*(Se estiver usando o modo standalone `pnpm run mcp`, aponte para `"url": "http://127.0.0.1:6011/mcp"`.)*

### Fallback: `stdio` (para clientes que não suportam HTTP)
Se o seu cliente MCP exigir comando local `stdio` em vez de `url`, passe a flag `--stdio` (requer Node.js v22+):

```json
{
  "mcpServers": {
    "ghost-writer": {
      "command": "node",
      "args": ["/caminho/para/ghost-writer/server/mcp-server.ts", "--stdio"]
    }
  }
}
```

---

## 3. Pasta onde os livros são salvos (`GW_BOOKS_DIR`)

Por padrão, tanto o Studio quanto o MCP leem e gravam em `./books` dentro do repositório.  
Para salvar os livros em outra pasta (ex.: `~/Documents/MeusLivros`), defina `GW_BOOKS_DIR`:

```bash
GW_BOOKS_DIR=/Users/seu-usuario/Documents/MeusLivros pnpm run dev
```

---

## 4. Tools e Resources disponíveis

- **Resources:**
  - `gw://guide/formatting` — manual de sintaxe Markdown editorial (imagens laterais, tamanhos, `[center]`/`[right]`/`[left]`, citações `>`, listas) e fluxo recomendado.
  - `gw://guide/auditing` — protocolo editorial detalhado para os 6 passes especializados de auditoria (regras de ouro, evidência obrigatória, respeito a alertas `intentional` e checklist por lente).
  - `gw://guide/book-creation` — playbook guiado em 4 estações para começar livros do zero (Ficção e Não-Ficção).
- **Livros & Busca (`server/mcp/tools/books.ts`):**
  - `gw_list_books`, `gw_create_book`, `gw_get_book_overview`, `gw_search_book`
  - `gw_update_book_meta`, `gw_upsert_part`, `gw_delete_part`, `gw_update_translation_meta`
- **Capítulos & Seções (`server/mcp/tools/chapters.ts`):**
  - `gw_get_chapter`, `gw_save_chapter` (com `kind`, `hideChrome`, `preset`, `lang`), `gw_replace_in_chapter`, `gw_delete_chapter`
- **Mundo, Notas & Arte (`server/mcp/tools/world.ts`):**
  - `gw_get_characters`, `gw_upsert_character`, `gw_delete_character`, `gw_save_characters`
  - `gw_get_tags`, `gw_add_mark`, `gw_update_mark`, `gw_delete_mark`, `gw_upsert_tag_category`, `gw_delete_tag_category`, `gw_save_tags`
  - `gw_get_illustrations`, `gw_upsert_illustration`, `gw_delete_illustration`, `gw_save_illustrations`
  - `gw_list_images`, `gw_save_image` *(lista e salva imagens em `assets/` e `referencias/imagens/`, incluindo fotos 3×4)*
- **Base de Conhecimento (`server/mcp/tools/knowledge.ts`):**
  - `gw_list_knowledge_files`, `gw_read_knowledge_file`, `gw_save_knowledge_file`, `gw_delete_knowledge_file`, `gw_search_knowledge` *(arquivos `.md`, `.txt`, `.csv`, `.json` em `conhecimento/` do livro e da coleção)*
- **Histórico & Rollback por livro (`server/mcp/tools/history.ts`):**
  - Cada mutação MCP grava automaticamente um snapshot no Git interno do livro (`books/<id>/.git`) ou da coleção (`books/<collectionId>/.git`).
  - `gw_history_log`, `gw_history_snapshot`, `gw_history_diff`, `gw_history_restore` *(cria safety snapshot antes de reverter)*
- **Coleções & Livros (`server/mcp/tools/collections.ts`):**
  - `gw_list_collections`, `gw_create_collection`, `gw_promote_book_to_collection`, `gw_add_tome`, `gw_update_collection`, `gw_reorder_collection_books`, `gw_attach_book_to_collection`, `gw_detach_book_from_collection`
  - `gw_get_collection_overview`, `gw_search_collection`, `gw_get_collection_characters`, `gw_upsert_collection_character`
- **Fios Invisíveis, Cânone & Coerência (`server/mcp/tools/threads.ts`):**
  - `gw_get_threads`, `gw_upsert_thread`, `gw_delete_thread`
  - `gw_upsert_canon_fact`, `gw_delete_canon_fact`
  - `gw_report_coherence_issue`, `gw_update_coherence_issue`, `gw_record_audit_run`
