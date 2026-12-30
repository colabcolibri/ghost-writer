# Recuperar uma conversa do Coautor

Ao voltar ao mesmo livro em qualquer navegador conectado ao mesmo servidor, abra o Coautor. O Writer procura a execução pendente e recupera o texto e as operações já registrados. Se o processo ainda estiver ativo, a resposta continua no mesmo balão. Reconectar consulta a execução original e nunca reenvia o pedido.

## Como continuar

- **Reconectando** aparece enquanto o Writer tenta restabelecer a conexão.
- Se o servidor continuar indisponível, **Verificar resposta** consulta a mesma execução novamente. Evite repetir o pedido enquanto ela puder estar em andamento.
- **Execução interrompida** indica que o registro terminou sem confirmação de encerramento. Confira a obra, as propostas e o histórico de versões. Uma operação **Sem confirmação** pode ter alterado o livro antes da queda.
- **Preparar retomada** coloca um pedido de conferência no campo de texto quando há um pedido anterior e o campo está livre. Revise e envie quando quiser. Essa ação por si só não executa ferramentas nem refaz alterações.
- Um aviso de resposta indisponível pode aparecer em conversas antigas ou quando o registro expirou. O texto já registrado fica no histórico. Respostas que nunca foram registradas não podem ser reconstruídas pelo Writer.

Uma queda pode encerrar o processo do provedor. Nesse caso o Writer recupera o que recebeu até a interrupção. Não há garantia de continuidade do raciocínio interno do modelo ou de conclusão das ferramentas iniciadas. Alterações salvas pelo agente seguem o histórico normal do livro.

## Resumos ao vivo

Nas configurações do motor de IA, **Mostrar resumos de raciocínio dos agentes** controla a exibição neste navegador. O bloco aparece quando o conector BYOA envia um resumo. Alguns provedores enviam trechos aos poucos, outros entregam um bloco completo ou só a resposta. O contador mede o tempo observado pela interface.

Ao chegar a resposta, o bloco se recolhe. Clique nele para reler enquanto estiver disponível. A interface mantém até 32 prévias em memória, com os últimos 16 mil caracteres de cada uma. Durante a execução, o servidor pode reenviar a prévia ao reconectar. Depois de encerrar a execução e recarregar a página, só o histórico da conversa permanece. O Writer exclui as prévias do banco de conversas e do registro de recuperação. O próprio CLI pode ter regras de armazenamento diferentes.

### Antigravity e Codex

O Antigravity usa o protocolo ACP nas conversas ao vivo quando o CLI oferece suporte a `agy acp --stdio`. O Ghost carrega a sessão anterior e exibe apenas os novos eventos. A frequência dos trechos depende do modelo. Se a versão instalada não oferecer ACP, o Ghost usa o modo de impressão. Para diagnosticar uma incompatibilidade, inicie o servidor com `GHOST_AGY_TRANSPORT=print`. Nesse modo, a prévia pode ficar indisponível.

O Codex usa o perfil isolado do Ghost. Se aparecer um erro 401, confira a conexão nas configurações do motor de IA e faça login pelo conector do Codex. A sessão do aplicativo de desktop é independente. O login do conector dispensa copiar chaves ou arquivos de autenticação.

## Onde ficam os dados

O Writer grava o pedido em SQLite antes de iniciar o provedor. Cada parte da resposta e cada evento de ferramenta são registrados no servidor antes da entrega à aba. O histórico fica em `~/.gw/writer-conversations/` ou `GW_HOME_DIR/writer-conversations/`, separado pelo caminho da biblioteca e pelo identificador do livro. Livros lineares e interativos usam o mesmo mecanismo. Os arquivos podem conter texto privado e dados de ferramentas. Quem acessa a mesma obra nesse servidor pode consultar o histórico.

O navegador guarda preferências, a conversa aberta, o rascunho do próximo pedido e identificadores de recuperação. Ao abrir uma obra, o servidor importa uma vez o JSON anterior. O navegador também oferece o histórico local antigo para completar a importação. Abra a obra em cada perfil usado antes de limpar seus dados. Mensagens antigas já descartadas e divergências entre cópias não são reconstruídas automaticamente. As cópias antigas ficam preservadas mesmo após excluir uma conversa no novo histórico.

Para fazer backup, encerre o Writer e copie a pasta inteira junto com a biblioteca, incluindo `.gw-chat-attachments` na raiz dos livros. O banco contém as referências às imagens. Mudar o caminho da biblioteca ou o identificador da obra muda a chave do banco. A sessão privada do provedor não é parte da conversa arquivada. Ao continuar em outra aba, o coautor usa uma seleção do histórico como contexto.

### Registro temporário de recuperação

A engine guarda os eventos das novas execuções do painel em `~/.gw/run-journal` ou em `GW_HOME_DIR/run-journal`. O registro é separado por biblioteca, livro e execução. Pode conter texto da obra, identificador de sessão, erros e prévias dos parâmetros e resultados de ferramentas. Proteja essa pasta como protegeria seus manuscritos. Excluir uma conversa local não apaga imediatamente o registro temporário do servidor.

Somente esse registro temporário tem limite de 8 MiB por execução. Ao atingir esse limite ou se o disco falhar, o chat pode continuar ao vivo, mas a reprodução por eventos fica limitada ao trecho gravado. O registro expira 24 horas após a última gravação e a limpeza ocorre ao iniciar outras execuções.

## Desenvolvimento

Em sistemas Unix com suporte a `--watch-kill-signal`, `pnpm dev` adia a recarga automática da API enquanto houver uma conversa do Coautor em execução. Isso vale a partir da próxima inicialização do comando. Encerrar o servidor manualmente ou matar o processo ainda pode interromper a execução.

## Instalação local e biblioteca

O SQLite faz parte do Node usado pelo Writer. Não é preciso instalar ou iniciar um servidor de banco. O aplicativo instalado usa por padrão `~/.ghost-writer/data/books/`. O desenvolvimento usa `books/` dentro do projeto. Para abrir a mesma biblioteca nos dois, selecione a mesma pasta nas configurações ou defina `GW_BOOKS_DIR` com o caminho absoluto. Mantenha também o mesmo perfil (`GW_HOME_DIR`, por padrão `~/.gw`). A atualização do aplicativo mantém o perfil fora da pasta de versões.

## O que o coautor consulta

Guardar uma conversa e decidir o que mostrar ao modelo são operações separadas. A conversa completa fica disponível para leitura no painel. Com o contexto da obra ativo, o Writer monta o pedido em etapas.

1. Ao retomar sem sessão do provedor, [o resumo da conversa](../src/modules/agent/conversation.ts) inclui trechos das quatro mensagens válidas mais recentes e até dois pedidos anteriores do autor, selecionados por palavras em comum entre os 80 anteriores. O orçamento é de 3.000 caracteres para os dados desse resumo. Uma decisão antiga que só apareceu na resposta da IA pode ficar de fora. Cite a mensagem para recuperá-la explicitamente.
2. [A preparação do pedido](../server/core/coauthor-harness.ts) considera a obra, o foco, a habilidade escolhida, preferências, memória editorial e até duas pesquisas relacionadas. Com o contexto pausado, essa preparação da obra fica desativada. Uma citação que você incluir manualmente continua fazendo parte da mensagem.
3. [A busca automática](../server/core/coauthor-retrieval.ts) usa o índice textual SQLite FTS5 do Ghost Core. Procura nas cenas ou capítulos salvos, fichas, pesquisas ativas e materiais habilitados da obra e da coleção. Prioriza até quatro cenas ou capítulos escolhidos. **Citar trecho** inclui diretamente a seleção. No livro-jogo, [o índice de cenas](../server/core/narrative-context.ts) também mostra entradas e destinos.
4. A busca consulta pedidos anteriores do autor na mesma conversa. Um pedido curto como “continue isso” pode aproveitar palavras do pedido anterior. Respostas do coautor e mensagens marcadas com contexto pausado ficam fora dessa busca. A sessão do provedor pode reter contexto anterior.
5. Se a busca textual na obra não encontrar resultados, o Writer pode buscar por significado com um modelo já disponível localmente. Essa etapa usa o mesmo componente do Ghost Core que o Analyst. Ela não baixa modelos. Defina `GW_AUTO_SEMANTIC=0` para desligá-la. A ferramenta explícita [gw_semantic_search](../server/mcp/tools/vectors.ts) tem índice próprio para capítulos, conceitos e materiais e pode baixar o modelo no primeiro uso.

## Como conferir

Em uma nova mensagem, abra **Fontes** para conferir termos, trechos, origem e método de seleção. O painel registra o que o Writer preparou antes da resposta. Confira as operações para ver consultas posteriores e a versão salva para confirmar uma edição. Mensagens antigas sem registro de fontes continuam sem esse detalhe.

A busca inclui até seis trechos, com até 480 caracteres da obra ou 320 de um pedido anterior. Cada arquivo de conhecimento fornece até 250 mil caracteres. A busca semântica é aproximada e progressiva. Amostra até 64 trechos por fonte e 2.048 no total, calculando até oito novos vetores por consulta com BGE-M3 ou 32 com E5. Pode deixar de encontrar uma passagem relevante. Para garantir que o coautor receba uma frase específica, cite o trecho.

O índice automático fica em memória e é reconstruído após reiniciar. O registro de fontes acompanha a mensagem no SQLite. Desativar um material o exclui das próximas buscas e preserva os trechos já registrados nas conversas antigas.

## Continuidade entre conversas e volumes

**Fios & Coerência** guarda fatos, acontecimentos e decisões editoriais em `threads.json` no diretório da obra ou da coleção. Esses registros continuam disponíveis quando você inicia outra conversa. O histórico do chat fica no SQLite. Uma sugestão do coautor só entra no cânone quando alguém a registra como fato confirmado.

1. Abra um fio e escolha **Livro** para uma história local ou **Coleção** para compartilhá-lo entre volumes.
2. Adicione um acontecimento à cena ou capítulo em que ele ocorre. Em uma bifurcação, indique no resumo qual escolha leva a esse resultado.
3. No volume seguinte, edite o mesmo fio da coleção. Adicione a consequência e selecione o evento em **Causado por**. Um evento pode ter uma causa explícita e várias consequências no mesmo fio.
4. Vincule fatos confirmados ao fio pelo cânone. Rascunhos e fatos substituídos ficam fora da recuperação automática. Registros antigos sem status seguem a convenção do editor e contam como confirmados.
5. Inicie outra conversa com o contexto ligado. Abra **Fontes** para conferir os vínculos recuperados. A busca automática considera resumos compartilhados. Manuscritos e conversas privadas dos demais volumes ficam fora dela.

O Writer reaproveita o índice FTS5 e a busca semântica do Ghost Core para localizar fatos e eventos. Além da pesquisa por texto, a memória prioriza a cena ou capítulo atual, os vínculos com fatos, fios e referências de regras de continuidade. Fios resolvidos podem voltar quando relevantes. O coautor recebe até dois registros por escopo junto dos trechos recuperados. Uma cadeia é resumida a até quatro eventos e três consequências diretas, sujeita ao limite de texto.

### Contrato do coautor

Use `gw_editorial_memory` com `bookId`, `query` e, quando aplicável, `chapterId` ou `passageId`. Consulte os registros completos em `gw_get_threads`. Use `gw_mutate_thread` com autorização do autor para guardar decisões. Em `beats`, cada evento guarda o volume em `bookId`, o ID da cena ou capítulo em `chapterId` e a causa opcional em `causeId`. A causa deve existir antes do evento na lista do mesmo fio. A posição na lista por si só não estabelece causalidade.

Omitir `beats` ao editar preserva os acontecimentos. Enviar uma lista substitui todos eles. Releia o fio antes da substituição e preserve IDs, origens, vínculos e acontecimentos que não estejam sendo editados. Use `scope` igual a `collection` apenas se o compartilhamento estiver autorizado.
