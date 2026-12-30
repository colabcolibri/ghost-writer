import { externalHint, registerExternalTools } from './tools/external.ts'
import { gamebookHint } from './gamebook-instructions.ts'
import { registerNarrativeTools } from './tools/narrative.ts'
import { registerResearchTools } from './tools/research.ts'
import { compactHint, registerCompact } from './compact.ts'
import {skillStore} from '../core/coauthor-skills.ts'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { markdownFootnoteHint, registerSkillDirectoryTools } from '@ghost/engine'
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
import { installMcpScopeGuard, type McpBookScope } from './scope-guard.ts'

export interface McpToolDoc {
  name: string
  category: string
  title: string
  description: string
  params: string[]
  readOnly: boolean
  destructive: boolean
}

export interface McpResourceDoc {
  name: string
  uri: string
  title: string
  description: string
  content: string
}

export interface McpDocsSnapshot {
  serverName: string
  version: string
  endpoint: string
  instructions: string[]
  tools: McpToolDoc[]
  resources: McpResourceDoc[]
}

const SERVER_INSTRUCTIONS = [
  'Você está conectado ao Ghost Writer (Ateliê de Livros) via MCP local.',
  gamebookHint,
  externalHint,
  'Use o bookId em foco. Consulte gw_editorial_memory para decisões e contexto relevantes. Liste livros só se precisar localizar o alvo.',
  'Em obras lineares use gw_search_book para localizar trechos exatos/literais e gw_get_chapter para ler apenas os capítulos necessários.',
  'Em livros de Não-Ficção, use gw_semantic_search para buscar por significado (em capítulos, conceitos e conhecimento/) e gw_vector_analysis para obter cobertura determinística de conceitos, conceitos descobertos e sobreposições entre capítulos antes de auditar.',
  'Em não ficção, consulte os tipos ativos em gw_get_book_overview. Use gw_get_concepts e target=concept. Para reconstruir do zero, extraia do manuscrito antes de confrontar o catálogo anterior. Revise regras herdadas. Não crie fichas individuais para participantes de exemplos.',
  'Para ajustar diretrizes de IA (voz, público, estilo visual, regras) ou a taxonomia estruturante de Não-Ficção, use gw_mutate_book (target: "agent_context" | "taxonomy").',
  'Prefira gw_mutate_chapter (action: "replace") para edições pontuais e tools granulares (gw_mutate_entity, gw_mutate_illustration, gw_mutate_tags) em vez de reescrever arquivos inteiros.',
  'Em revisões de continuidade, use gw_review_overview com compare para conferir as transições. Em ajustes locais consulte apenas os trechos necessários.',
  'Consulte a Base de Conhecimento (conhecimento/) com gw_list_knowledge_files, gw_read_knowledge_file e gw_search_knowledge antes de escrever ou auditar lore e regras.',
  'Use gw_mutate_illustration (action: "save_image") para salvar ilustrações (assets) ou fotos 3x4 e referências (references), e vincule o avatar 3x4 do personagem via avatarImage em gw_mutate_entity (target: "character", action: "upsert").',
  'Consistência Visual Obrigatória: antes de gerar ou salvar qualquer imagem, consulte gw_get_characters em ficção ou gw_get_concepts em não ficção, gw_get_illustrations e gw_list_images para reutilizar as referências visuais existentes dos personagens e cenários.',
  'As mutações diretas com snapshot gravam o histórico no Git interno do livro. Uma proposta narrativa fica pendente e não altera o manuscrito. Use gw_history_log, gw_history_diff e gw_history_mutate (action: "restore") para auditar ou reverter mudanças.',
  markdownFootnoteHint,
  'Consulte o resource gw://guide/formatting antes de inserir notas de rodapé, imagens, alinhamentos ([center], [right], [left]) ou citações (>).',
  'Use bookKind para escolher gw://guide/auditing-fiction ou gw://guide/auditing-nonfiction.',
  'Consulte o resource gw://guide/writing-review antes de executar revisões de escrita/prosa (saltos lógicos e transições, redundância, clareza/ritmo ou copidesque). Delegue apenas análises independentes via gw_mutate_subtask. Um editor consolida os resultados e valida as referências.',
  'Consulte o resource gw://guide/book-creation quando o autor quiser começar ou estruturar um livro do zero (Ficção ou Não-Ficção) passo a passo.',
  'Leia capítulos extensos com gw_get_chapter(limit=6000, offset=0). Use nextOffset se necessário. Ao editar, envie expectedRevision da leitura e prefira replace em trechos. Nunca substitua o capítulo inteiro por uma leitura parcial.',
  'Use gw_list_skills, gw_read_skill e gw_read_skill_reference para consultar skills editoriais no padrão agentskills.io (SKILL.md) sob demanda.',
]

export function createGhostWriterMcpServer(
  booksRoot: string,
  scope?: McpBookScope,
  compact = false,
  mcpUrl?: string,
): McpServer {
  const server = new McpServer(
    {
      name: 'ghost-writer-mcp',
      version: '1.0.0',
    },
    {
      instructions: compact && scope ? compactHint : SERVER_INSTRUCTIONS.join(' '),
    },
  )

  if (scope) {
    installMcpScopeGuard(server, scope)
  }
  if (scope && compact) {
    registerCompact(server, scope, () => registerAllModules(server, booksRoot, undefined, scope, mcpUrl),
      () => createGhostWriterMcpServer(booksRoot, scope, false, mcpUrl))
  } else registerAllModules(server, booksRoot, undefined, scope, mcpUrl)
  return server
}

function registerAllModules(server: McpServer, booksRoot: string, onCategory?: (cat: string) => void, scope?: McpBookScope, mcpUrl?: string): void {
  onCategory?.('Guias')
  registerEditorialResources(server)
  onCategory?.('Livros & Configuração')
  registerBookTools(server, booksRoot)
  onCategory?.('Capítulos & Texto')
  registerChapterTools(server, booksRoot)
  onCategory?.('Coleções & Tomos')
  registerCollectionTools(server, booksRoot)
  onCategory?.('Elenco, Conceitos, Tags & Ilustrações')
  registerWorldTools(server, booksRoot)
  onCategory?.('Fios, Cânone, Coerência & Auditorias')
  registerThreadTools(server, booksRoot)
  onCategory?.('Vetores & Busca Semântica')
  registerVectorTools(server, booksRoot)
  onCategory?.('Base de Conhecimento')
  registerKnowledgeTools(server, booksRoot)
  registerResearchTools(server, booksRoot)
  onCategory?.('Livro-jogo & Ghost Script')
  registerNarrativeTools(server, booksRoot)
  onCategory?.('Conexões MCP externas')
  registerExternalTools(server, booksRoot, scope)
  onCategory?.('Histórico Git')
  registerHistoryTools(server, booksRoot)
  onCategory?.('Subagentes em Paralelo')
  registerSubtaskTools(server, booksRoot, mcpUrl, scope)
  onCategory?.('Skills (agentskills.io)')
  registerSkillDirectoryTools(server, {
    prefix: 'gw',
    store: skillStore(booksRoot),
  })
}

export async function getMcpDocsSnapshot(
  booksRoot: string,
  endpoint = 'http://127.0.0.1:6010/mcp',
): Promise<McpDocsSnapshot> {
  const tools: McpToolDoc[] = []
  const resourcePromises: Array<Promise<McpResourceDoc>> = []
  let currentCategory = 'Geral'

  const collector = new McpServer({ name: 'ghost-writer-mcp', version: '1.0.0' })
  const origRegisterTool = collector.registerTool.bind(collector)
  const origRegisterResource = collector.registerResource.bind(collector)

  collector.registerTool = ((name: string, config: Record<string, unknown>, cb: unknown) => {
    const inputSchema = (config.inputSchema || {}) as Record<string, unknown>
    const annotations = (config.annotations || {}) as {
      readOnlyHint?: boolean
      destructiveHint?: boolean
    }
    tools.push({
      name,
      category: currentCategory,
      title: String(config.title || name),
      description: String(config.description || ''),
      params: Object.keys(inputSchema),
      readOnly: Boolean(annotations.readOnlyHint),
      destructive: Boolean(annotations.destructiveHint),
    })
    return (origRegisterTool as (...args: unknown[]) => unknown)(name, config, cb)
  }) as typeof collector.registerTool

  collector.registerResource = ((
    name: string,
    uri: string,
    config: Record<string, unknown>,
    cb: (u: URL) => Promise<{ contents: Array<{ text?: string }> }>,
  ) => {
    resourcePromises.push(
      cb(new URL(uri)).then((res) => ({
        name,
        uri,
        title: String(config.title || name),
        description: String(config.description || ''),
        content: res.contents[0]?.text || '',
      })),
    )
    return (origRegisterResource as (...args: unknown[]) => unknown)(name, uri, config, cb)
  }) as unknown as typeof collector.registerResource

  registerAllModules(collector, booksRoot, (cat) => {
    currentCategory = cat
  })

  const resources = await Promise.all(resourcePromises)

  return {
    serverName: 'ghost-writer-mcp',
    version: '1.0.0',
    endpoint,
    instructions: SERVER_INSTRUCTIONS,
    tools,
    resources,
  }
}
