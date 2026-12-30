> **Plano histórico.** A implementação atual está em [Conexões MCP externas](conexoes-mcp.md). A proposta original abaixo inclui recursos futuros e caminhos antigos. Consulte o [contrato atual](../server/mcp/README.md#conexões-mcp-externas) para integrar o agente.

# MCP Client Hub Interno — AS-IS & TO-BE

> **Objetivo:** Permitir que o **Ghost Writer (Ateliê de Livros)** se conecte a servidores MCP externos (Google Drive/Docs, Notion, GitHub, Figma, APIs próprias, etc.) com autenticação própria (Bearer/Headers, Stdio ou OAuth 2.1), disponibilizando essas ferramentas de forma unificada e econômica para **todos os agentes e subagentes** do chat (`agy`, `claude`, `codex`, `gemini`).

---

## 1. Estado Atual (AS-IS)

Hoje o Ghost Writer atua **exclusivamente como Servidor MCP** (expondo dados do livro para fora), sem capacidade nativa de atuar como **Cliente MCP** de serviços externos.

### 1.1 Arquitetura Atual
- **Servidor MCP do GW:** [`server/mcp/create-server.ts`](../server/mcp/create-server.ts) instancia um `McpServer` (`ghost-writer-mcp`) e registra 8 grupos de tools internas (`books`, `chapters`, `collections`, `world`, `threads`, `knowledge`, `history`, `subtasks`).
- **Exposição HTTP:** [`server/mcp/http-handler.ts`](../server/mcp/http-handler.ts) serve o protocolo MCP em `/mcp` dentro do servidor Vite/API ([`server/books-api-plugin.ts`](../server/books-api-plugin.ts)).
- **Injeção nos Agentes do Chat:** [`server/core/agent/adapters.ts`](../server/core/agent/adapters.ts) e [`server/core/agent/agent-runner.ts`](../server/core/agent/agent-runner.ts) conectam cada provedor (`agy`, `claude`, `codex`, `gemini`) apenas ao MCP local do próprio GW (`http://127.0.0.1:<port>/mcp`).
- **Interface do Chat:** [`src/modules/agent/StudioAgentDrawer.tsx`](../src/modules/agent/StudioAgentDrawer.tsx) permite escolher provedor, modelo, anexar imagens/prints e disparar subagentes, mas não possui seletor de fontes/MCPs externos.

### 1.2 Limitações do AS-IS
1. **Sem autonomia externa no chat:** para buscar documentos no Google Drive, páginas no Notion ou dados externos, o usuário precisa copiar e colar manualmente na Base de Conhecimento (`conhecimento/`).
2. **Configuração fragmentada por CLI:** se o usuário quiser conectar um MCP externo, precisa configurar credenciais separadamente em cada CLI (`claude`, `codex`, `gemini`, `agy`), sem gerenciamento central no GW.
3. **Risco de explosão de contexto:** conectar vários MCPs diretamente em cada agente despejaria dezenas ou centenas de schemas de tools em todo prompt, deixando as respostas mais lentas e caras.
4. **Sem suporte unificado a OAuth 2.1 / Tokens no GW:** não existe armazenamento seguro de tokens externos fora do repositório de livros.

---

## 2. Estado Futuro (TO-BE)

O Ghost Writer passa a contar com um **MCP Client Hub** no backend e um **Gateway Lazy de 3 meta-tools** dentro do `ghost-writer-mcp`, complementados por uma interface de gestão de conexões e um seletor leve na barra do chat.

### 2.1 Arquitetura Proposta

```mermaid
flowchart LR
    U[Autor no Chat / StudioAgentDrawer] -->|Seleciona MCPs ativos ou /mcp| AR[agent-runner.ts]
    AR -->|Contexto + gw_ext_*| AG[Agente / Subagente: agy, claude, codex, gemini]
    AG -->|Chama 3 meta-tools| GW[Ghost Writer MCP Server]
    GW --> HUB[MCP Client Hub / mcp-hub-service.ts]
    HUB -->|StreamableHTTP / SSE + Bearer ou OAuth 2.1| EXT1[MCP Remoto: Notion, Colibri, Figma...]
    HUB -->|Stdio + env vars| EXT2[MCP Local: Google Workspace, Filesystem, SQLite...]
    HUB <-->|Lê/Atualiza tokens com 0600| STORE[(~/.gw/mcp-connections.json)]
```

### 2.2 Princípios de Design (DRY · SOLID · SRP)
- **Responsabilidade única por módulo:**
  - `server/core/mcp-client/connection-store.ts` — leitura/escrita atômica em `~/.gw/mcp-connections.json` (fora de `books/` e nunca versionado em Git), mascaramento de segredos ao enviar para o front-end.
  - `server/core/mcp-client/oauth-manager.ts` — fluxo OAuth 2.1 + PKCE (`code_verifier`, `state`, callback local, troca de código e refresh automático de `access_token`).
  - `server/core/mcp-client/hub-manager.ts` — ciclo de vida de conexões MCP (`Client` do `@modelcontextprotocol/sdk`), pool de clientes conectados, cache curto de lista de tools e encerramento limpo.
  - `server/mcp/tools/external-gateway.ts` — registra as 3 meta-tools no `createGhostWriterMcpServer`.
- **Gateway Lazy (3 meta-tools) para economia de tokens:**
  1. `gw_ext_list_servers(onlyEnabled?)` — retorna os MCPs cadastrados, status (`connected`, `auth_required`, `error`), descrição e contagem de tools.
  2. `gw_ext_inspect_tools(serverId, query?)` — lista ou filtra as tools e `inputSchema` apenas do servidor solicitado pelo agente naquele momento.
  3. `gw_ext_call_tool(serverId, toolName, args)` — executa a tool no MCP externo usando a autenticação salva e devolve o resultado estruturado ao agente.
- **Conexão única para todos os provedores:** como todos os provedores e subagentes já recebem o MCP do GW, eles herdam automaticamente acesso a todos os MCPs externos sem configuração duplicada por CLI.

### 2.3 Transportes & Autenticação Suportados

| Transporte | Casos de Uso | Métodos de Auth |
| --- | --- | --- |
| **HTTP (`StreamableHTTP` / `SSE`)** | Notion, Figma, Linear, Stripe, Colibri, servidores em nuvem | Sem auth · `Bearer Token` / `API Key` / Headers customizados · `OAuth 2.1 + PKCE` |
| **Local (`Stdio`)** | Google Drive/Docs/Gmail local, Filesystem, SQLite, Playwright, scripts `npx`/`uvx` | Variáveis de ambiente (`env`) e argumentos CLI (`args`) |

> O comportamento exato (OAuth, Token ou Stdio) depende do que cada servidor MCP oferece; o Hub abstrai todos eles atrás da mesma interface `gw_ext_*`.

### 2.4 Segurança e Privacidade
- Credenciais ficam **exclusivamente** em `~/.gw/mcp-connections.json` (permissão `0600`), jamais dentro de `books/` nem em `localStorage`.
- A API HTTP nunca devolve tokens ou segredos em claro para o navegador — apenas flags (`hasToken: true`, `tokenPreview: "••••a8f2"`, `oauthConnected: true`, `expiresAt`).
- Conexões podem ser ativadas/desativadas globalmente ou filtradas por conversa na barra do chat.

### 2.5 Experiência do Usuário (UI)
1. **Configurações → Conexões MCP (`McpConnectionsDialog` / aba em `SettingsDialog`):**
   - Cadastrar nova conexão (catálogo com presets rápidos + formulário customizado HTTP/Stdio).
   - Configurar autenticação (`Sem auth`, `Bearer/Headers` ou botão `Conectar com OAuth`).
   - Botão **Testar conexão** (lista quantas tools foram descobertas e exibe erro legível se falhar).
   - Ativar/desativar ou excluir com `AppConfirmDialog`.
2. **Barrinha do Chat (`StudioAgentDrawer.tsx`):**
   - Chip discreto no rodapé do composer (ex.: `MCPs: 2 ativos`) + suporte a atalho `/mcp` para marcar rapidamente quais servidores externos ficam disponíveis para a conversa atual.

### 2.6 Endpoints HTTP Planejados (`server/books-api-plugin.ts`)
- `GET /api/mcp/connections` — lista conexões (com segredos mascarados) e status.
- `POST /api/mcp/connections` — cria ou atualiza uma conexão.
- `DELETE /api/mcp/connections/:id` — remove conexão e tokens.
- `POST /api/mcp/connections/:id/test` — conecta, valida credenciais e retorna contagem/nomes das tools.
- `POST /api/mcp/oauth/:id/start` — gera URL de autorização PKCE para abrir no navegador.
- `GET /api/mcp/oauth/callback` — recebe `code` + `state`, conclui troca de tokens, salva em `~/.gw/mcp-connections.json` e fecha/notifica a aba.

---

## 3. Plano de Implementação em Fases

1. **Fase 1 — Base, HTTP/Bearer, Stdio & Gateway Lazy:**
   - `connection-store.ts`, `hub-manager.ts`, `external-gateway.ts` (3 meta-tools), rotas `/api/mcp/connections*`, modal de configurações e seletor `/mcp` no chat.
2. **Fase 2 — OAuth 2.1 + PKCE & Refresh Automático:**
   - `oauth-manager.ts`, fluxo de login via navegador + callback local + renovação transparente de `refresh_token`.
3. **Fase 3 — Catálogo de Presets:**
   - Modelos prontos de preenchimento rápido (Google Workspace, Notion, GitHub, Filesystem, Colibri) na tela de criação de conexão.
