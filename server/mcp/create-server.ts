import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { registerEditorialResources } from './resources.ts'
import { registerBookTools } from './tools/books.ts'
import { registerChapterTools } from './tools/chapters.ts'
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
        'Leia apenas os capítulos necessários com gw_get_chapter e prefira gw_replace_in_chapter para edições pontuais.',
        'Consulte o resource gw://guide/formatting antes de inserir imagens, alinhamentos ([center], [right], [left]) ou citações (>).',
      ].join(' '),
    },
  )

  registerEditorialResources(server)
  registerBookTools(server, booksRoot)
  registerChapterTools(server, booksRoot)
  registerWorldTools(server, booksRoot)

  return server
}
