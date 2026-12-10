import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { registerEditorialResources } from './resources.ts'
import { registerBookTools } from './tools/books.ts'
import { registerChapterTools } from './tools/chapters.ts'
import { registerCollectionTools } from './tools/collections.ts'
import { registerHistoryTools } from './tools/history.ts'
import { registerKnowledgeTools } from './tools/knowledge.ts'
import { registerSubtaskTools } from './tools/subtasks.ts'
import { registerThreadTools } from './tools/threads.ts'
import { registerVectorTools } from './tools/vectors.ts'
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
        'Comece listando os livros com gw_list_books e inspecionando a estrutura (incluindo agentContext e nonfictionTaxonomy) com gw_get_book_overview.',
        'Use gw_search_book para localizar trechos exatos/literais e gw_get_chapter para ler apenas os capítulos necessários.',
        'Em livros de Não-Ficção, use gw_semantic_search para buscar por significado (em capítulos, conceitos e conhecimento/) e gw_vector_analysis para obter cobertura determinística de conceitos, conceitos descobertos e sobreposições entre capítulos antes de auditar.',
        'Para ajustar diretrizes de IA (voz, público, estilo visual, regras) ou a taxonomia estruturante de Não-Ficção (tipos ativos, critérios de inclusão e verificação), use gw_update_agent_context e gw_update_nonfiction_taxonomy.',
        'Prefira gw_replace_in_chapter para edições pontuais e tools granulares (gw_upsert_character, gw_upsert_illustration, gw_add_mark) em vez de reescrever arquivos inteiros.',
        'Consulte a Base de Conhecimento (conhecimento/) com gw_list_knowledge_files, gw_read_knowledge_file e gw_search_knowledge antes de escrever ou auditar lore e regras.',
        'Use gw_save_image para salvar ilustrações (assets) ou fotos 3x4 e referências (references), e vincule o avatar 3x4 do personagem via avatarImage em gw_upsert_character.',
        'Consistência Visual Obrigatória: antes de gerar ou salvar qualquer imagem, consulte gw_get_characters (physicalTraits, visualStyle, avatarImage, referenceImages), gw_get_illustrations e gw_list_images para reutilizar as referências visuais existentes dos personagens e cenários.',
        'Toda alteração gera um snapshot automático no Git interno do livro; use gw_history_log, gw_history_diff e gw_history_restore para auditar ou reverter mudanças.',
        'Consulte o resource gw://guide/formatting antes de inserir imagens, alinhamentos ([center], [right], [left]) ou citações (>).',
        'Consulte o resource gw://guide/auditing antes de executar auditorias estruturais, de coerência, continuidade, elenco, linha do tempo, voz ou coleção.',
        'Consulte o resource gw://guide/writing-review antes de executar revisões de escrita/prosa (saltos lógicos e transições, redundância, clareza/ritmo ou copidesque) — e dispare os revisores especialistas em paralelo via gw_spawn_subtask sempre que possível.',
        'Consulte o resource gw://guide/book-creation quando o autor quiser começar ou estruturar um livro do zero (Ficção ou Não-Ficção) passo a passo.',
      ].join(' '),
    },
  )

  registerEditorialResources(server)
  registerBookTools(server, booksRoot)
  registerChapterTools(server, booksRoot)
  registerCollectionTools(server, booksRoot)
  registerWorldTools(server, booksRoot)
  registerThreadTools(server, booksRoot)
  registerVectorTools(server, booksRoot)
  registerKnowledgeTools(server, booksRoot)
  registerHistoryTools(server, booksRoot)
  registerSubtaskTools(server, booksRoot)

  return server
}
