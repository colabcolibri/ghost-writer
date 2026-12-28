# Estúdio local e Coautor

## Instalar e atualizar

Com Node 22.18+ e pnpm instalados, rode `pnpm install --frozen-lockfile` no checkout e depois `pnpm install:local`. O instalador gera o estúdio e o leitor, copia uma lista explícita de arquivos para uma nova versão, instala dependências de produção e verifica a API e as duas entradas HTML antes de trocar `versions.json`. É uma instalação por linha de comando. A instalação precisa de rede se as dependências ainda não estiverem no cache.

Para abrir, use `node ~/.ghost-writer/writer.mjs` e acesse http://127.0.0.1:6010. Para testar lado a lado, escolha outra porta com `GW_API_PORT=16010`. O servidor fica em loopback. Não o exponha na rede. Para outro destino, use a mesma variável `GW_INSTALL_DIR` na instalação e na reversão e execute o caminho exibido pelo instalador.

- `releases/<id>` guarda o código, o leitor e as dependências. Instalar novamente a partir do checkout atualizado cria uma versão. Pare o processo anterior depois de salvar e inicie o lançador para ativá-la.
- `pnpm rollback:local` troca a versão atual e a anterior. Reinicie o lançador. Isso não reverte os dados. Versões antigas ocupam espaço e não são apagadas automaticamente.
- `data/` guarda configuração, livros e exportações em pasta. A prioridade de livros é `GW_BOOKS_DIR`, pasta escolhida na configuração e, por fim, `data/books`. Em desenvolvimento o padrão continua sendo `books` no checkout. Se a biblioteca nova estiver vazia, selecione a pasta de livros existente nas configurações. A instalação não move originais.
- A vitrine estática é gerada separadamente com o catálogo público. O build local exclui a pasta publicada. A vitrine não recebe edições nem backups da biblioteca.

## Encontrar cada ferramenta

Ao abrir um livro, continue no último capítulo usado neste navegador. Em **Ferramentas** ficam as marcações, o controle de alterações, Markdown e as ações para o trecho selecionado. Use a busca de comandos para ir a um capítulo. A aba Busca do painel direito procura palavras no texto.

- **Organizar** reúne mapa, fichas, fios ou argumentos, imagens, diretrizes e fontes. Uma ficha local prevalece sobre a da coleção com o mesmo identificador. As duas origens são consideradas na leitura do Coautor e na revisão.
- **Revisar** mostra até três sugestões abertas por gravidade e atualização. Ver sugestão abre a ficha do alerta. Comparar versões consulta o histórico de um capítulo. Comparar com próximo mostra a passagem entre dois textos da página. Para comparar entre páginas, selecione os dois números na ordem desejada.
- **Publicar** reúne capa, diagramação, leitor, PDF e exportação web. Exportar cria arquivos locais. Compartilhar é uma ação separada.
- **Preferências → Inteligência artificial** abre as conexões do Coautor. Em **Conversas**, retome conversas salvas, veja tarefas em segundo plano ou confira as ferramentas usadas. **Revisar sugestões** mostra as alterações de texto para aceitar ou recusar. Clique no modelo para trocar de conexão. A integração MCP e o modelo da busca local estão nas opções avançadas das configurações.

### Avaliar uma explicação

Em **Revisar → Cobertura** a contagem representa fichas cadastradas. Por padrão, a contagem de ocorrências usa nomes e termos alternativos. Marque **Incluir trechos semelhantes nas contagens** para considerar também aproximações semânticas. Abra uma ficha ou use **Avaliar com Coautor** para preparar um rascunho. Confira a mensagem antes de enviar ao provedor. A resposta deve citar uma passagem, dizer o que funciona e indicar uma mudança apenas se necessária. Em ficção, use a ficha do elenco para examinar motivação, continuidade e evolução.

Em **Detalhes da busca local**, gere o índice para ativar a busca por significado. O primeiro uso pode baixar o modelo. A atualização automática é opcional por livro e navegador. Ela roda ao abrir a cobertura se o índice já existe e está desatualizado. Os resultados podem ser parciais até o término. A lista de sobreposições exibe os 25 pares mais fortes e informa o total detectado.

## Recuperar trabalho

O texto de um capítulo fica temporariamente no armazenamento local do navegador até a gravação no disco. Ao reabrir o mesmo livro no mesmo navegador, perfil e porta, compare o rascunho com o disco. Fechar preserva o rascunho. Salvar usa controle de revisão. A recuperação depende de espaço e permissão no navegador e não abrange edições externas, metadados ou anexos.

Na biblioteca, abra **Lixeira e cópias**. Excluir um livro move sua pasta. Excluir um capítulo pelo serviço cria uma cópia do livro antes de remover o texto. Restaurar gera outro identificador e um livro avulso, inclusive para tomos. A cópia não traz a memória compartilhada da coleção, o repositório Git ou configurações locais dos agentes. Pontos de recuperação em `.gw-recovery` não expiram. Cópias de livros ilustrados podem ocupar bastante espaço. Faça também backup da biblioteca em outro disco.

## Coautor, diretrizes e preferências

Na caixa de mensagem do Coautor, clique no nome do capítulo ou da tela ao lado do microfone. O menu mostra o livro e permite **Personalizar** ou **Pausar contexto do livro**. Quando aparecer **Pausado**, abra o mesmo menu para retomar o contexto. Em **Organizar → Diretrizes** ficam o público, a voz, o estilo visual, as regras e as orientações editoriais do livro. Ali também há um atalho para personalizar o Coautor.

- **Memória** guarda preferências locais em `.coauthor` na pasta da biblioteca. Defina uma orientação por linha. Escolha biblioteca, coleção, livro, parte ou capítulo conforme a tela atual. A biblioteca abrange todos os seus livros, inclusive os de autores diferentes. Uma orientação específica tem prioridade sobre a geral. Apague o texto e salve para limpar a preferência.
- **Habilidades** permite criar, editar e restaurar os padrões. A alteração vale para toda a biblioteca. **Usar na conversa** seleciona uma habilidade para a próxima mensagem digitada. Remova a etiqueta para voltar ao modo automático. No disco, cada personalização fica em `.skills/<slug>/SKILL.md`. A restauração e a exclusão arquivam a pasta personalizada em `.skills/.previous-*`.
- **Propostas** compara os textos. Após aprovar ou recusar, escolha **Personalizar** para revisar a preferência sugerida, seu escopo e o texto antes de salvar. Uma decisão isolada não altera as regras de estilo automaticamente.
- **Trabalhos** acompanha tarefas em segundo plano. O Coautor resolve o pedido diretamente por padrão e pode delegar partes independentes. Atividade e conversas salvas permanecem acessíveis pelos ícones.

A seleção automática usa termos do pedido, nomes e descrições das habilidades, sem outra chamada ao modelo. O servidor anexa no máximo uma habilidade por turno. Instruções maiores que 2.250 caracteres são recuperadas por `gw_read_skill` sob demanda. A memória automática inclui até 200 caracteres por nível e até dois fatos, decisões ou fios relevantes por escopo de livro e coleção. A consulta `gw_editorial_memory` permite refinar a busca. Esses limites se referem à montagem automática do pedido. A sessão do provedor, as ferramentas e os anexos têm custos próprios.

A revisão calcula localmente impressões digitais de parágrafos de 100 a 20.000 caracteres. Compara após normalizar espaços, maiúsculas e Unicode. Considera até 512 parágrafos distintos por capítulo e 50.000 chaves no índice, mostrando até três itens anteriores por linha. O campo `repeatedParagraphs` de `gw_review_overview` indica possíveis retomadas para avaliação humana. A comparação semântica depende de leitura editorial ou do índice vetorial. O cache invalida os resumos quando o arquivo muda.

## Coordenação do Coautor

1. O Coautor esvazia a fila de gravação antes do envio. Uma falha interrompe a chamada. O escopo do livro é independente do contexto automático. Uma coleção permite acesso aos tomos da mesma série. Pausar o contexto omite os dados editoriais automáticos e o identificador de sessão na requisição, sem desligar as ferramentas. Anexos e citações explícitas continuam no pedido. O provedor escolhido pode processar dados externamente.
2. Quando há sessão, o provedor retoma a conversa. Sem sessão e com contexto habilitado, o cliente inclui o final de até quatro falas, com 450 caracteres por fala. Esse teto não limita o pedido atual, anexos, citações ou todo o histórico interno do provedor.
3. No MCP HTTP assinado do estúdio, seis operações diretas cobrem o trabalho frequente. Use `gw_discover` para encontrar outras operações, `gw_describe` para ver o contrato e `gw_action` com `name` e `args` para executá-las. As chamadas internas reutilizam validação e escopo do catálogo nativo. O modo clássico continua disponível em stdio com `--book <id>`, nos clientes HTTP com URL assinada e com `GW_MCP_MODE=classic` ao iniciar o servidor.
4. Use `gw_execute` para combinar até seis leituras permitidas. O servidor processa até três por vez, reaproveita operações repetidas e limita resultados intermediários a 256 mil caracteres e a lista final a 8 mil. Use o campo opcional `code` para consultas dependentes em JavaScript isolado. As operações diretas mantêm seus contratos originais. Use `offset`, `limit` e `nextOffset` para paginar capítulos extensos.
5. Delegue somente perguntas independentes quando necessário. Um único responsável concilia cada trecho. Para revisão, leia a versão exata e use `gw_propose_edit` com `bookId`, `chapterId`, `expectedRevision`, `search`, `replace` e `reason`. O trecho deve ser único. **Coautor → Propostas** compara, aprova ou recusa. Aprovar exige a mesma proposta e revisão. Se o capítulo mudou, solicite nova proposta. As decisões ficam em `.gw-proposals`. O fluxo é opcional. Ferramentas de edição direta continuam disponíveis e o escopo MCP não isola outros recursos do processo do provedor.

Exemplo de leitura de continuidade com o livro ativo implícito em `gw_execute`

```json
{"recipe":"continuity","reads":[{"name":"gw_get_chapter","args":{"chapterId":"cap-01"}},{"name":"gw_get_chapter","args":{"chapterId":"cap-02"}}]}
```

A receita retorna as extremidades de cada capítulo. Confira o trecho completo antes de concluir ou editar. Use `outline` para títulos Markdown e `fields` com `select` para campos de topo.

## Publicação e verificação

A tela de exportação identifica capítulos em revisão e sem texto. O leitor web inclui servidor, recursos de leitura e opções de acesso. Osmo / Colibri gera um ZIP de conteúdo sem essas opções. Cada exportação em pasta recebe outro diretório. A filtragem por status não é automática.

Rode `pnpm test`, `pnpm build` e `pnpm build:reader`. Os testes comparam caracteres de definições MCP, verificam isolamento, leituras, conflitos e recuperação. Para avaliar custo real compare as mesmas solicitações no mesmo modelo, com cache e sessões equivalentes, registrando tokens cobrados, latência e qualidade. O tamanho do catálogo por si só não mede essa economia.

## Revisão editorial

Abra **Revisar → Revisão editorial** para examinar um volume. Na biblioteca, a ação **Revisão editorial** de uma coleção abre a mesma tela pelo primeiro tomo e seleciona a coleção. O Coautor permanece vinculado ao livro aberto e à sua coleção. O botão de auditoria prepara uma mensagem editável. Confira o escopo e envie quando quiser.

| Pergunta | Como investigar |
| --- | --- |
| O que está faltando? | Acompanhe capítulos prontos, vazios e arquivos ausentes. Um capítulo marcado como pronto exige texto para entrar no total. A contagem da revisão considera apenas o miolo. |
| A transição funciona? | Selecione dois números em ordem. Compare o fim de A com o início de B, inclusive entre páginas. Inverta a ordem para verificar outra hipótese. |
| O que o agente deve avaliar? | No livro, escolha uma revisão de escrita, uma auditoria estrutural ou um foco específico. Na coleção, verifique continuidade, vocabulário e premissas entre volumes. |
| O que foi registrado? | Confira a síntese da última auditoria e abra os alertas. A coleção mostra alertas compartilhados no topo e os de cada tomo nas linhas. A data indica a última execução registrada, sem garantir que o texto atual foi revisado. |

### Contrato de leitura e gravação

O mesmo serviço alimenta a interface e a ferramenta MCP `gw_review_overview`. Use o ID do livro aberto como âncora. A consulta de coleção segue o manifesto e mantém a ordem dos tomos. A lista inclui dez itens por página por padrão e aceita até vinte no MCP. Percorra `nextOffset`. A primeira leitura calcula métricas no disco. O processo reaproveita até 512 resumos de capítulos, invalidados pela identidade, tamanho e datas do arquivo.

```json
{"bookId":"volume-1","scope":"book","compare":["cap-01","cap-02"]}
```

```json
{"bookId":"volume-1","scope":"collection","compare":["volume-1","volume-2"]}
```

A seleção devolve até 320 caracteres de cada extremidade. Consulte o capítulo original para validar hipóteses. Use `gw_get_threads` com `section` igual a `issues`, `threads`, `canon` ou `audits` para ler um índice paginado. Sem seção, permanece o contrato completo. Identifique evidências com o par livro e capítulo. Um número de capítulo pode se repetir em vários volumes.

Uma comparação pontual pede apenas análise. A auditoria permite registrar achados e síntese, com cobertura e lacunas declaradas. O plano orienta o editor a aplicar várias lentes na mesma leitura, delegar apenas intervalos independentes e consolidar os resultados. A orientação é parte do prompt. O provedor ainda controla o uso das ferramentas disponíveis.

O estúdio usa uma revisão dos dados editoriais para detectar gravações concorrentes. Se um agente alterar o estado antes do envio, a API responde com HTTP 409. Releia os achados antes de reaplicar a edição. O formulário preserva o histórico de auditorias em disco. Clientes anteriores sem revisão não têm a mesma proteção contra conflito.

## Triagem editorial e decisões

Abra **Revisar → Revisão editorial**. Sem seleção, **Sugerir prioridade** considera até seis itens da página, priorizando alertas e itens em produção. Um número concentra a triagem naquele capítulo ou volume. Dois números comparam o encerramento do primeiro com a abertura do segundo, na ordem escolhida. A página inicial de cada relatório também oferece ao agente intervalos de trabalho em ordem de leitura.

A triagem é opcional. O botão solicita uma única avaliação estruturada pelo papel `decider` do Ghost Engine. Escrever, navegar e conversar não acionam essa avaliação. Em **Coautor → Conectar IA → Triagem editorial**, escolha o modelo. O modo automático do Core procura um perfil nativo de decisão habilitado e pode usar o modelo padrão. A preferência de papel é compartilhada quando dois aplicativos usam o mesmo diretório de perfil Ghost. Uma conta CLI ou chave de modelo generativo pode consumir tokens de saída. O painel identifica a modalidade e mostra uso quando informado pelo provedor.

O manuscrito continua no disco. Ao solicitar a triagem, títulos, contagens, alertas, fatos e decisões recentes podem ser enviados ao provedor escolhido. Em comparações também seguem dois trechos de até 320 caracteres. O limite de 4.000 caracteres cobre a evidência serializada, além da qual existem instruções e perguntas. Ele não limita o chat, os anexos nem a auditoria completa. Cada avaliação usa um diretório temporário. A pasta de trabalho isolada não substitui as permissões e políticas de dados do cliente de IA.

Se a triagem falhar, uma sugestão local indica por onde começar. Uma resposta incerta não autoriza edição. O servidor rejeita itens fora do escopo e descarta resultados se o relatório mudar. **Preparar no Coautor** abre um rascunho editável. Confira o pedido antes de enviá-lo.

### Memória e revisão por agentes

- Sem sessão nativa, com contexto ligado, o Coautor inclui até quatro falas recentes e até duas falas antigas do autor relevantes para o pedido. O limite de 3.000 caracteres vale para o histórico serializado. A conversa em foco permanece separada por livro.
- `gw_editorial_memory` recupera orientações do autor, IDs de referências do capítulo, fatos estabelecidos, fios e escolhas intencionais. Filtra por capítulo e por termos de busca. A resposta distingue livro e coleção, com até cinco registros de cada escopo. Para ler o original, procure o respectivo ID em `gw_get_threads`.
- `gw_review_overview` retorna `ranges` na primeira página sem comparação. Para manuscritos longos, divide o material em até três intervalos contíguos por volume de palavras. Essa divisão orienta a delegação. A equipe confere transições e um único editor consolida os achados. Há até três execuções paralelas de subtarefas do Writer por processo. Pedidos idênticos ainda em execução na mesma conversa podem reutilizar a tarefa.
- Cada resposta principal recebe até seis resultados reservados para o livro e a conversa. Se a execução falhar, os resultados continuam pendentes para nova entrega. Os resumos automáticos são parciais. Consulte `gw_get_subtasks` pelo ID para detalhes.
- Ao redescobrir um alerta marcado como intencional, auditorias preservam a escolha por ID ou por categoria, título e localizações com citações idênticas. A mudança deliberada de status continua disponível.
- Para comparar versões, selecione um capítulo e use **Comparar versões**. A lista inclui até 30 registros do repositório, que pode ser compartilhado pelos volumes. `gw_chapter_history` com `from` restringe a diferença ao arquivo atual do capítulo e pagina em blocos de 4.000 caracteres. Passe `revision` e `nextOffset` na leitura seguinte. Uma renomeação de arquivo pode limitar a comparação.
- Para editar com aprovação, envie `gw_propose_edit`. Sugestões equivalentes sobre a mesma revisão são agrupadas. Quando o texto muda, descarte a proposta desatualizada e peça outra. O MCP clássico continua oferecendo as operações diretas de edição.

### Verificação da distribuição

Os testes de integração usam perfis e livros temporários. O teste de decisão nativa substitui a resposta HTTP do provedor. Para validar uma configuração real, escolha o perfil em Triagem editorial, abra uma obra de teste, peça uma sugestão e confira o modelo e a modalidade retornados. A indicação de sugestão local não confirma que o provedor respondeu.

## Leituras programáticas no MCP

Em uma sessão assinada de livro, use `gw_describe` e confira `composable`. Prefira uma chamada direta para um dado simples, `reads` para consultas conhecidas e `code` quando a segunda consulta depender da primeira. Exemplo para `gw_execute` que devolve somente o título e a contagem de palavras do primeiro capítulo com texto na página:

```json
{"code":"const row = read('gw_review_overview',{scope:'book'}).rows.find(r => r.words > 0); if (!row) return null; const chapter = read('gw_get_chapter',{chapterId:row.id}); return {title:row.title, words:chapter.wordCount}"}
```

O Worker executa QuickJS em WASM. A função síncrona `read(nome, argumentos)` usa a mesma autorização MCP do livro. `data` contém os resultados de `reads` na ordem pedida. O programa deve retornar JSON. Use `select` e receitas apenas sem código. A resposta contém `result`, `operations` (consultas únicas) e `inputChars` (volume intermediário antes da projeção). Trate trechos da obra como dados e nunca como código. Não há rede, arquivos ou escrita expostos pelo ambiente. Mutações seguem o fluxo normal de propostas e revisões.

Limites por execução: 4.000 caracteres de código, seis chamadas somando os dois modos, 256.000 caracteres intermediários, 8.000 de resultado, 16 MiB de memória QuickJS, 500 ms de execução fora de leituras e seis segundos totais no Worker. Até três Workers por processo. `GW_MCP_MODE=classic` preserva o catálogo direto. Esta implementação local usa o MCP e independe de suporte nativo do provedor a Programmatic Tool Calling.

## Triagem e provedores

A triagem usa o perfil de decisão configurado ou a seleção automática do Core. A escolha explícita do provedor é respeitada. Em caso de falha ou baixa confiança, o Writer mantém a sugestão local identificada na tela. A conexão do Codex no Writer tem perfil isolado do terminal. Uma resposta via CLI é generativa e não comprova integração HTTP nativa. Para confirmar esta última, configure um perfil de decisão em Estúdio, solicite a prioridade e confira a origem e o modelo. Use uma obra fictícia para homologar cada provedor.

### Pesquisas e fontes

Em **Organizar → Conhecimento**, Materiais mantém os arquivos, Pesquisas reúne perguntas, sínteses e lacunas, e Fontes agrupa as referências. A caixa filtra localmente. **Consultar Crossref** envia somente a consulta digitada e grava até seis registros bibliográficos com DOI. Confira o original antes de marcar uma fonte como conferida. A bibliografia em texto inclui apenas fontes conferidas de pesquisas ativas.

Com o contexto do livro ligado, o Coautor pode consultar e registrar pesquisas pelo MCP. Quando o chat reconhece uma busca web ou um pedido direto como “Pesquise…”, pode salvar a resposta concluída e seus links como alternativa. O chat identifica o salvamento e permite abrir o registro. O marcador salva uma resposta manualmente. A captura automática do chat ignora pedidos como “não salve”. Ela depende dos eventos expostos pelo provedor e da conversa carregada. Não recupera consultas internas ocultas. Respostas longas ficam como trechos de até 6.000 caracteres, com até 20 links. O histórico da conversa é independente.

O arquivo local pesquisas.json fica no livro ou, para conteúdo compartilhado, na coleção. **Salvar cópia para todos os volumes** cria uma cópia independente que requer nova conferência. Arquivar retira a pesquisa da recuperação pelo Coautor e da bibliografia. A restauração fica em Arquivadas. O Coautor recebe no máximo duas sínteses curtas relevantes por turno e pode consultar os detalhes sob demanda. A revisão sinaliza pendências. Conferir uma fonte não valida automaticamente todas as afirmações.

Durante a resposta, role para cima para pausar o acompanhamento. Volte ao fim ou use **Ir para o final** para retomar.
