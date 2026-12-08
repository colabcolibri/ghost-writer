import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { registerEditorialResources } from './mcp/resources.ts'
import { registerBookTools } from './mcp/tools/books.ts'
import { registerChapterTools } from './mcp/tools/chapters.ts'
import { registerWorldTools } from './mcp/tools/world.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PROJECT_ROOT = path.resolve(__dirname, '..')
const BOOKS_ROOT = path.resolve(PROJECT_ROOT, 'books')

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
registerBookTools(server, BOOKS_ROOT)
registerChapterTools(server, BOOKS_ROOT)
registerWorldTools(server, BOOKS_ROOT)

async function main(): Promise<void> {
  const transport = new StdioServerTransport()
  await server.connect(transport)
  console.error(`[ghost-writer-mcp] running on stdio (books: ${BOOKS_ROOT})`)
}

main().catch((error) => {
  console.error('[ghost-writer-mcp] fatal error:', error)
  process.exit(1)
})
