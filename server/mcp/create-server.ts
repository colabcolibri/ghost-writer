import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { registerEditorialResources } from './resources.ts'
import { registerBookTools } from './tools/books.ts'
import { registerChapterTools } from './tools/chapters.ts'
import { registerCollectionTools } from './tools/collections.ts'
import { registerHistoryTools } from './tools/history.ts'
import { registerKnowledgeTools } from './tools/knowledge.ts'
import { registerThreadTools } from './tools/threads.ts'
import { registerWorldTools } from './tools/world.ts'

export function createGhostWriterMcpServer(booksRoot: string): McpServer {
  const server = new McpServer(
    {
      name: 'ghost-writer-mcp',
      version: '1.0.0',
    },
    {
      instructions: [
        'Você está conectado ao Ghost Writer (Ateliê de Livros) via MCP local.',
        'Comece listando os livros com gw_list_books e inspecionando a estrutura com gw_get_book_overview.',
        'Use gw_search_book para localizar trechos e gw_get_chapter para ler apenas os capítulos necessários.',
        'Prefira gw_replace_in_chapter para edições pontuais e tools granulares (gw_upsert_character, gw_upsert_illustration, gw_add_mark) em vez de reescrever arquivos inteiros.',
        'Toda alteração gera um snapshot automático no Git interno do livro; use gw_history_log, gw_history_diff e gw_history_restore para auditar ou reverter mudanças.',
        'Consulte o resource gw://guide/formatting antes de inserir imagens, alinhamentos ([center], [right], [left]) ou citações (>).',
        'Consulte o resource gw://guide/auditing antes de executar auditorias estruturais, de coerência, continuidade, elenco, linha do tempo, voz ou coleção.',
      ].join(' '),
    },
  )

  registerEditorialResources(server)
  registerBookTools(server, booksRoot)
  registerChapterTools(server, booksRoot)
  registerCollectionTools(server, booksRoot)
  registerWorldTools(server, booksRoot)
  registerThreadTools(server, booksRoot)
  registerKnowledgeTools(server, booksRoot)
  registerHistoryTools(server, booksRoot)

  return server
}
