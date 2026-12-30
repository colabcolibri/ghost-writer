# Ficção interativa no Ghost Writer

**Como começar** — Na biblioteca, use **Novo → Novo Livro → Livro-jogo**. Escolha **Livro-jogo em branco** ou **Adaptar**. Para testar com uma história pronta, abra **Ver modelos jogáveis → A Estação** na tela inicial do livro. Em **Publicar → Livro impresso**, siga as escolhas de teste e baixe o PDF A5.

Consulte a seção 6 para aprender a escrever, a seção 11 para a arquitetura dos formatos, a seção 12 para a edição em papel, a seção 13 para o estado da entrega, a seção 14 para coautoria e MCP e a seção 15 para árvore, gestão e recuperação de versões.

## Escrever o texto e ensinar pelas escolhas

Em **Escrita → Texto da cena**, digite em Markdown ou selecione um trecho e use a barra de formatação. **Ctrl/Cmd + B** aplica negrito e **Ctrl/Cmd + I** aplica itálico. **Prévia** mostra a formatação e **Editar** devolve o texto. Use **Jogar** para ver as variáveis e as condições resolvidas. Abra **Ferramentas de teste** para conferir opções bloqueadas, comparar valores ou pedir uma revisão ao coautor.

- Para todos os leitores de uma cena, use **Destaque** no ponto desejado do texto.
- Para quem escolheu uma opção específica, abra **Adicionar escolha → Nota de chegada** ou expanda **Nota de chegada** na escolha existente. O cartão **Para refletir** aparece depois do título, antes da prosa do destino. Apague o conteúdo para removê-lo.
- Para uma observação privada, use **Revisão → Nota editorial**. O conteúdo de uma nota de chegada faz parte da obra publicada.

Abra **Ver modelos jogáveis → O banco azul**. Jogue uma vez, volte e troque a pergunta. As duas opções chegam à mesma conversa, com aprendizados diferentes. [Ler o exemplo](../examples/o-banco-azul.ghost).

### Markdown e Ghost Script

Separe os blocos com uma linha em branco. O leitor usa o [analisador dos capítulos](../src/lib/editorial/markdown.ts) para títulos, alinhamento, ênfase, listas, citações, divisores, tabelas, destaques e imagens. Também aceita código, links externos HTTP(S) e mailto, notas embutidas `^[Texto]` ou referências `[^1]` com definição `[^1]: Texto`. Mantenha a definição e a referência no mesmo bloco condicional. As notas são reunidas ao final do trecho. Imagens devem ser arquivos locais PNG, JPEG ou WebP, como `![O cais](assets/cais.png)`. O HTML exportado incorpora os arquivos. HTML arbitrário aparece como texto.

O editor visual protege os prefixos de comando na prosa. Em Ghost Script, prefira listas com hífen e escape linhas literais que comecem por `@`, `::`, `+ ` ou `* ` com uma barra invertida. A nota de chegada ocupa o quarto campo da escolha e usa uma string JSON. Use `\n\n` dentro da string para separar parágrafos. O editor visual grava as aspas e quebras de linha para você.

```text
:: inicio | Uma pausa
+ Esperar -> resposta | | | "**Escutar** também é dar tempo para responder."
+ Terminar a frase -> resposta

:: resposta | A resposta
Marina pousou a xícara.

:::callout[tip]
Que outra pergunta você faria?
:::
@finish
```

O cartão usa os valores após os efeitos de chegada. A escolha seguinte substitui ou limpa a nota, inclusive em retornos. O modo `play` de `gw_narrative` entrega `view.arrival` quando há texto. O PDF numerado reserva seções distintas para chegadas diferentes e reúne estados equivalentes de novo nas passagens seguintes. Na prova manual, o lembrete acompanha a instrução de desvio.

## 1. Especificação de @ghost/narrative

A unidade de execução é uma passagem com identificador estável, título editorial, blocos de texto, efeitos de entrada e saídas ordenadas. O grafo admite ciclos, convergência, escolhas paralelas e finais explícitos. A primeira passagem inicia a partida. A posição das demais só define a ordem editorial. Renomear um título preserva os links. Mudar um ID exige revisar referências e saves.

O pacote TypeScript fica inicialmente em narrative/ no repositório do Writer, para que o checkout seja autocontido. Sem React, I/O, modelo de IA ou dependências na execução. Separar compilação, execução, análise e adaptadores. A extração para ghost-core deve preservar os testes de contrato, o formato serializado e a versão semântica.

### Contratos e invariantes

1. compile(source) normaliza quebras de linha e produz JSON serializável ou erro localizado. Nunca executar expressões da obra como código. Recusar IDs duplicados, destinos inexistentes, variáveis desconhecidas, tipos incompatíveis, escolhas sem texto e finais com saídas.
2. runtime(story) expõe início, observação e escolha. Estado inclui passagem, valores, visitas, eventos consumidos, semente e histórico de índices. Uma transição não muda seu argumento. Um erro invalida a transição inteira.
3. Avaliar a guarda no estado anterior. Aplicar efeitos da escolha em ordem, entrar no destino, registrar visita e aplicar efeitos locais. Avaliar eventos em ordem de declaração até estabilizar. Cada evento dispara no máximo uma vez por chegada. Só então renderizar variações e saídas. Eventos monotônicos quanto ao conjunto consumido garantem término. Uma passagem sem escolha habilitada só encerra a partida quando marcada como final.
4. Guardar o índice original da escolha, inclusive quando saídas anteriores estiverem ocultas. Reproduzir com a mesma semente e revisão. A partida é reconstruída pelas decisões e pela semente, com legado opcional validado. A migração entre edições requer autorização e replay verificável.
5. O analisador percorre estados distintos em largura e registra testemunhas mínimas. A chave precisa incluir tudo que pode afetar o futuro. Limitar visitas na chave apenas se a linguagem só consultar presença. Ao atingir orçamento, indicar cobertura parcial. Uma busca incompleta não prova impossibilidade. Aleatoriedade limita a prova à semente testada.
6. Diferenciar análise estrutural, cobertura executada e interpretação literária. Ausência de saída é erro reproduzível. Um ciclo visitável pode ser intencional. Um julgamento de qualidade pelo coautor deve passar por revisão humana.

## 2. Ghost Script v1

Um arquivo UTF-8. Declarações antes da primeira passagem. Uma instrução por linha. IDs ASCII começam por letra e admitem números, ponto, hífen e sublinhado. Literais booleanos, números finitos e strings JSON. Pontos agrupam variáveis por convenção. Por exemplo inventario.chave, helena.sabe, mundo.dia e eu.coragem.

```text
@plot Descobrir o preço da luz
@var chave = false
@var tempo = 0
@event chuva | tempo >= 2 | chave = true
@goal verdade | farol | Descobrir a origem do farol

:: cais | Ato I · O cais
O mar recua.
+ Investigar -> casa | !chave | chave = true; tempo += 1
+ Entrar -> farol | chave

:: casa | Ato I · A casa
Há uma chave na mesa.
+ Voltar -> cais | | tempo += 1

:: farol | Ato II · A luz
@if chave
A chave gira.
@end
@finish
```

- A guarda vazia permite a escolha. Usar comparações == != > >= < <=, booleanos, negação, conjunção && e disjunção ||. A conjunção tem precedência. Reservar barras verticais para separar campos. Condicionais de prosa admitem aninhamento.
- Efeitos usam =, += e -=. Separe atribuições com ponto e vírgula ou vírgula em escolhas, @do, @event e @every. Por exemplo, `ouviu = true; diario += "escuta"` equivale a `ouviu = true, diario += "escuta"`. Textos entre aspas e listas JSON conservam sua pontuação. @do aplica a lista na entrada. Valores numéricos representam estoque, atributos, dinheiro e relógio. Booleanos representam pistas, missões e condições. Strings representam estados nomeados. @event combina guarda e efeitos. Para atrasar uma consequência, usar relógio e condição. Interpolar valores com {{id}}.
- Usar @goal para ligar um marco obrigatório a uma ou mais passagens alternativas separadas por vírgula. Qualquer uma satisfaz o marco. Conferir os marcos por rota ao chegar aos finais.
- Usar conjuntos para itens únicos, eventos recorrentes para relógios e legado para memória entre partidas. Consulte a seção 8.

## 3. Plot e integração editorial

O formato interativo é independente de fiction/nonfiction. O livro-jogo abre diretamente no estúdio. Uma adaptação preserva o original. Texto fonte é a autoridade. O editor assistido altera as linhas da fonte, preservando a prosa vizinha. Manter a última versão editável mesmo com erro de compilação. Nunca publicar por engano o último build válido quando a fonte atual falhar.

O Plot declara intenção, marcos e expectativas locais. Planejar atos e arcos, associar descobertas a IDs e consultar rotas que violam obrigações. O autor pode importar texto do manuscrito e usar nomes do elenco. A cópia não deve reescrever o capítulo de origem. Distinguir verdade canônica, crenças de cada entidade, conhecimento do protagonista e memória do leitor. Use `@expect` para ligar predicados a IDs de personagens, fios e fatos canônicos. A consistência depende das regras escritas pelo autor. Alterar um vínculo não reescreve o cânone.

## 4. Entregas e critérios de aceite

| Etapa | Implementação e teste de aceite |
|---|---|
| 1. Núcleo | Compilar a amostra, percorrer os dois ramos, convergir com memórias distintas. Rejeitar entrada inválida com linha. Verificar imutabilidade em erro. |
| 2. Persistência | GET e PUT em /api/books/:id/narrative. Arquivo próprio narrative.ghost no diretório resolvido do livro, lock por obra, gravação temporária e rename. Rejeitar revisão obsoleta com 409. Testar edições concorrentes, rascunho inválido e livro sem arquivo. |
| 3. Autoria | Abrir obra existente, iniciar vazia ou por exemplo, criar passagem e escolha sem digitar sintaxe, editar variáveis e consequências, navegar pelo grafo e localizar erros. Conservar rascunho local entre sessões e oferecer recuperação explícita. |
| 4. Plot | Projetar uma descoberta obrigatória com duas alternativas. Omitir ambas numa rota e exibir a sequência que viola a regra. Distinguir intenção editorial de restrição bloqueante. |
| 5. Mecânicas | Exercitar inventário, tempo, confiança, guarda, conhecimento e evento persistente. Adicionar módulos optativos de combate, perícias, economia, missões e sobrevivência com presets e fichas próprias. |
| 6. Laboratório | Mostrar variáveis, guardas bloqueadas, replay, retorno, reinício e rota até cena. Medir cobertura de passagens, escolhas e finais. Expandir para testes nomeados, diferenças entre versões, ciclos fechados, simulação por perfis e múltiplas sementes. Mover buscas grandes para worker cancelável. |
| 7. Coautor | Expor leitura e análise por MCP com escopo de livro. Solicitar crítica contextual e exigir que propostas de escrita tragam revisão-base, diff, testes e aceite. Não permitir mutação silenciosa da obra. |
| 8. Publicação | Gerar HTML offline autônomo usando o mesmo runtime, slots locais e replay. Escapar conteúdo como dados. Gerar versão numerada para impressão com referências e fichas. Não prometer equivalência automática de regras digitais no papel. Conferir em navegador offline e imprimir em A5. |
| 9. Distribuição | Integrar também ao ZIP do Web Reader, traduções, mídia, temas, acessibilidade, migrações e SDK. Testar por versão, idioma, viewport e leitor de tela. |

## 5. Estratégia de verificação e evolução

- Executar node --test tests/narrative*.test.ts, pnpm test, pnpm build e pnpm build:reader. Verificar instalação local com pacote incluído. Não alterar livros reais nas fixtures.
- Manter obra de referência com 100 passagens, 3 atos, 6 personagens, 30 variáveis, 10 itens, 5 finais, morte evitável, mistério, relógio e desfecho secreto dependente dos três atos. Registrar testemunhas por final e regressões a cada mudança.
- Antes de liberar para obras extensas, medir tempo de compilação, latência de escolha, tamanho dos saves, memória da busca e custo de replay em 2.000 passagens. Testar corrupção, falha de quota, conflito em duas abas e conteúdo hostil. Não usar métricas simuladas como resultados.
- Preservar obra, rascunhos, builds e partidas em domínios distintos. Para rollback, manter cópia da fonte e da edição publicada. Não fazer downgrade automático de saves. Uma versão incompatível precisa de leitor antigo ou migração explícita.
- Para o grafo em escala, agrupar por atos e cenas, filtrar por personagem, marco, variável e cobertura. Para IA, entregar apenas o contexto necessário, citar passagens e reproduzir problemas antes de sugerir correções. Para impressão, revisar referências após qualquer renumeração.

## 6. Guia de uso da versão implementada

1. Crie um **Livro-jogo** pela biblioteca ou abra um livro-jogo salvo. Na barra lateral, **Estúdio de escrita** retorna às passagens. Em obras antigas que já continham os dois manuscritos, **Ficção interativa** mantém o acesso ao trabalho anterior.
2. Em **Escrita**, digite o **Título da cena** e o **Texto da cena**. Uma cena é uma passagem do livro e pode ter vários parágrafos. A primeira edição cria a abertura. Se preferir começar pelo planejamento, vá a **Enredo → Escrever enredo** e aplique sua premissa. **Guia** explica a etapa aberta. A lista de cenas fica na lateral. Em telas estreitas ou com a lateral fechada, use o seletor acima do texto. **Recursos da obra** reúne elenco, fios, ilustrações, conhecimento e diretrizes. Depois de salvar, o endereço da página identifica a cena para você poder reabri-la.
3. Em **Adicionar escolha**, informe a ação que o leitor verá, por exemplo “Abrir a carta”. Escolha **Criar uma nova cena** e dê um título ao destino, como “O segredo”. Use **Adicionar e abrir cena** para escrever a continuação ou **Adicionar e ficar aqui** para criar várias escolhas em sequência. As escolhas ficam logo abaixo da narrativa. Clique em **Escolhas** para ir até elas. Abra **Editar escolha, destino e regras** para alterar uma opção. **Testar cena** procura um caminho válido desde o início e abre a cena com o estado desse percurso. Use **Escrever cena** para preencher um destino vazio ou **Abrir cena** para editar um destino existente e **Voltar para** para retornar à origem. Uma cena sem escolhas encerra aquele caminho.
4. Use **Opções da cena** para reordenar, duplicar, excluir ou criar variações. Em **Universo e regras**, você pode guardar decisões em variáveis. Dentro de cada escolha, **Regras da escolha (opcional)** reúne as condições e os efeitos. Para editar Ghost Script, abra **Mais ferramentas → Ver código** pelo botão de três pontos. O mesmo menu permite importar, baixar e consultar versões. **Salvar** grava o manuscrito. Se houver alterações locais ao reabrir o livro, confira o rascunho antes de recuperar ou descartar.
5. Em **Enredo → Adicionar marco**, descreva uma descoberta obrigatória e selecione as cenas em que ela pode acontecer. A auditoria sinaliza finais alcançados sem passar por nenhuma delas. Abra a rota indicada para conferir. **Regras de continuidade** permite verificar condições na chegada a uma cena e vinculá-las ao elenco, aos fios narrativos ou aos fatos canônicos. A edição do leitor omite as notas editoriais.
6. No mapa, selecione uma passagem e examine entradas e saídas. As setas mudam o foco. Em **Gerenciar cena → Ver código**, o ID abre a linha no editor. O filtro pesquisa a representação compilada das cenas. O símbolo ? indica que a busca não observou a cena. **Jogar até aqui** usa uma rota encontrada na semente da auditoria.
7. Em **Auditoria → Teste os finais**, use **Jogar até aqui** para conferir um desfecho alcançado. No simulador, abra **Ferramentas de teste** e selecione **Comparar a partir daqui** para manter uma referência, volte e tente outra decisão. **Editar variáveis** aceita JSON com os mesmos nomes e tipos. A intervenção ocorre depois da entrada e os eventos serão reavaliados na próxima transição. Reinicie para voltar ao modo reproduzível. **Criar teste** adiciona uma verificação de destino e valores à fonte. Salve a alteração.
8. Em **Auditoria**, examine alertas e linhas sem cobertura. Varie a semente para explorar rolagens diferentes. A busca no navegador roda em worker descartável. Voltar à escrita cancela a busca. O limite atual é de 3.000 estados e 30.000 transições por rodada. O relatório de uma semente não cobre automaticamente as demais.
9. Em **Publicar → Leitor digital**, selecione **Formato** e use **Baixar edição** para exportar a fonte atual compilável, mesmo se ainda não estiver salva. HTML funciona localmente e o ZIP contém um index.html para hospedagem estática. Em **Livro impresso**, gere o PDF A5 com referências automáticas. A opção **Prova com ficha** gera HTML para regras que o leitor precisa aplicar à mão.
10. O leitor guarda a partida automaticamente no armazenamento do navegador, se disponível. Oferece três slots e download/importação JSON. A chave inclui o título e o conteúdo integral do script. Alterações geram outra edição. Guarde o HTML anterior junto com os saves. Em file://, a persistência pode variar por navegador e caminho. Para transferir uma partida, baixe o JSON.

### Referência rápida complementar

| Sintaxe | Significado |
|---|---|
| `@expect torre \| chave \| Entrada sem chave \| canon:abc` | Verifica a condição na chegada, após os eventos. O vínculo final é opcional e aceita character, thread ou canon seguido de dois-pontos e ID. Uma contradição gera alerta sem bloquear a partida. |
| `@stat moedas \| Moedas` | Expõe uma variável já declarada na ficha do leitor. |
| `@do dano = d6; vida -= $dano` | Rola um dado e usa o valor atualizado. Um dado aceita de 1 a 99.999.999 faces. |
| `* Abrir baú -> tesouro` | Escolha consumida uma única vez na partida. O prefixo + permite repetir. |
| `@goal pista \| carta,confissao \| Obter prova \| acusou` | Exige uma descoberta apenas em finais em que acusou é verdadeiro. |
| `@test salva \| 1 \| 0,0,0 \| amanhecer` | Reproduz escolhas numeradas a partir de zero, incluindo posições ocultas. Verifica o destino com a semente indicada. |
| `\@texto` | Escapa uma linha de prosa que começaria com um comando. Também serve para :: e prefixos de escolha. |

Use primeiro declarações de variáveis, depois regras que as consultem. O lado direito de um efeito ou comparação pode referenciar uma variável por $nome. Aspas duplas delimitam strings. Consulte [Markdown e Ghost Script](#markdown-e-ghost-script) para os formatos de prosa e notas. Condições aceitam parênteses, negação e grupos aninhados. O compilador limita a profundidade a 64, com até 512 grupos e 4.096 termos na expansão. As instruções @do sempre executam na entrada, mesmo se estiverem ao final do texto.

### Contratos implementados

- A fonte por obra é `narrative.ghost`. O PUT recebe `{source, revision}`. A revisão é o SHA-256 do texto anterior. A gravação é idempotente para texto igual. O lock é local ao processo. Editores externos não participam dele. O POST recebe `{source, title, author?, print?, zip?, hosted?, paper?}` e devolve JSON com HTML, arquivo ZIP ou JSON com a edição A5 conforme a seção 12. Não publica na internet.
- A ferramenta MCP `gw_narrative` recebe bookId e mode. Use source para a fonte salva, plot para o grafo e marcos, audit para explorar e play com path e seed para reproduzir. A ferramenta é de leitura. O botão de revisão em Enredo prepara uma mensagem com IDs vinculados e passagens sinalizadas. A leitura da fonte salva é feita por MCP. Revise as permissões do provedor antes de enviar uma obra privada.
- O leitor inclui só o runtime e os dados de execução, sem prompts, marcos, testes ou anotações de Plot. O arquivo digital contém todas as passagens e regras necessárias à execução. Não trate segredos narrativos como conteúdo protegido de inspeção.
- A instalação inclui o diretório narrative. A geração do HTML usa a API stripTypeScriptTypes do Node, que emite aviso experimental na versão local. A leitura do HTML gerado dispensa Node.

### Verificação reproduzível e limites

A fixture [Os nomes do mar](../examples/os-nomes-do-mar.ghost) serve para regressão estrutural. Há 100 passagens, 30 variáveis e 5 finais. Com semente 1 a busca visitou 983 estados, encontrou todas as passagens e reproduziu os cinco destinos. Os seis personagens e dez itens são modelados como variáveis. A fixture ilustra a escala da estrutura e não tem acabamento de romance comercial.

Os [testes](../tests/narrative.test.ts) cobrem ramificação, convergência, guardas, efeitos, erros, referências, sorteios, eventos, cenários, concorrência, isolamento MCP e exportação. Uma medição local separada em Node 26 com 2.000 passagens lineares levou aproximadamente 5 ms para compilar, 51 ms para explorar e 10 ms para refazer 1.999 escolhas. O heap usado ao final do processo de medição estava em cerca de 66 MB. É uma amostra pontual, sem garantia de latência para outros grafos.

### Limites da validação

A auditoria encontra contradições simples entre comparações e registra rotas concretas. Os limites de busca e a aleatoriedade impedem garantir todas as combinações em qualquer obra. Revise também o texto, os vínculos editoriais, a acessibilidade e as regras da edição impressa antes de publicar.

## 7. Passagens reutilizáveis e variáveis locais

Em **Escrita**, experimente **Loja compartilhada**. O cais e a ponte levam à mesma bilheteria. Ao sair, o leitor volta ao lugar de onde veio com o bilhete e o saldo atualizado. Um recibo aparece apenas na visita em que a compra aconteceu.

- **Chamar passagem** gera `+ Visitar -> @call loja`. A escolha aplica seus efeitos e guarda o endereço de origem e os valores locais. A nova chamada começa com os valores iniciais de todas as variáveis declaradas por `@local`.
- **Ir para** muda de cena dentro da mesma chamada. Uma variável local pode atravessar várias passagens de uma conversa.
- **Retornar à origem** gera `+ Voltar -> @return`. A mudança aplica os efeitos, restaura os valores locais da origem e reavalia eventos e escolhas sem repetir o `@do` de entrada. Para levar um resultado local para fora, use um efeito de retorno como `resultado = $resposta`, com resultado global.
- Sem origem, o retorno fica indisponível. O laboratório informa o motivo. Uma chamada pode conter outras, até 64 níveis simultâneos. No limite, a engine bloqueia novas chamadas e a auditoria sinaliza a rota. Um final explícito encerra toda a partida.
- Variáveis `@var`, eventos consumidos, escolhas de uso único e visitas são globais à partida. A auditoria distingue endereços de retorno diferentes. O leitor reconstitui as chamadas ao restaurar a partida. Na prova com ficha o leitor anota as origens e os valores locais. No PDF automático a engine calcula todos os retornos.

## 8. Inventário, memória e testes

Esta história curta pode ser colada inteira em **Mais ferramentas → Ver código** num livro de teste.

```text
@set bolsa = []
@var turnos = 0
@var segredo = false
@every tempo | turnos < 20 | turnos += 1
@legacy segredo
@test travessia | 1 | 0,1 | margem | segredo && bolsa == [] && turnos == 3

:: cais | No cais
@act Ato I
O barco se aproxima.
@if segredo
Você já sabe o nome do barqueiro.
@end
+ Pegar a ficha -> cais | bolsa lacks "ficha" | bolsa += "ficha"
+ Embarcar -> margem | bolsa has "ficha" | bolsa -= "ficha"; segredo = true

:: margem | Na outra margem
@act Ato II
O barqueiro se chama **Baltasar**.
@finish
```

- `@set` preserva a ordem de inserção de textos únicos. Para vários exemplares de um item, use um contador numérico.
- `@every` pode disparar novamente na próxima chegada. Aqui o contador inclui a entrada inicial e o retorno ao cais. `@event` dispara uma vez por partida.
- `@legacy segredo` habilita **Nova partida com legado** no final. Só as globais listadas, separadas por vírgula, atravessam a partida. Reiniciar normalmente restaura os valores iniciais.
- `@test` confere a sequência de índices originais e pode verificar uma condição adicional no destino. Aqui a primeira escolha é seguida da segunda, mesmo quando a primeira fica oculta.
- `@act` identifica o ato da passagem atual e das seguintes até outra declaração. No mapa, filtre por ato, mova as cenas e consulte quais regras leem ou alteram uma variável. As posições ficam no navegador por livro.

## 9. Revisar mudanças antes de publicar

1. Edite o título, a prosa, as variações condicionais e as saídas no editor visual. Digite as expressões das condições e dos efeitos nos campos correspondentes. A sessão mantém até 50 etapas para desfazer e refazer.
2. Antes de salvar, compare o rascunho com a revisão salva. A comparação busca uma rota por passagem anterior com orçamento de 1.500 estados. Confira rotas interrompidas, mudanças de destino e valores diferentes.
3. Na auditoria, execute simulações com 24 sementes e perfis que escolhem a primeira opção, a última, uma aleatória ou exploram alternativas. Cada partida tem limite de 250 passos. Reproduza as falhas e crie testes para as rotas importantes.
4. Para propor uma mudança via MCP, leia a revisão com `gw_narrative` e envie `bookId`, `revision`, `summary` e uma lista de alterações `edits` ou a `source` integral a `gw_narrative_propose`. O Writer mantém uma proposta pendente por livro. Em **Revisar proposta**, compare as mudanças por cena. **Aceitar e salvar** grava a versão completa e encerra a proposta. **Editar antes de aceitar** abre a sugestão no editor. **Aceitar e salvar** grava os ajustes do autor e encerra a proposta. Se o conteúdo já estiver salvo, use **Marcar como aplicada**. **Recusar proposta** exige confirmação e preserva o manuscrito. Uma proposta desatualizada continua disponível para comparação e download.

## 10. Leitor e edições

Na aba **Publicar**, confira a prévia em computador e celular. A prévia usa o leitor exportado em ambiente isolado, sem persistir partidas. Para configurar pela fonte, coloque os comandos antes da primeira passagem.

| Comando | Comportamento |
|---|---|
| `@theme paper` | Tema inicial. Também aceita `night` e `snow`. |
| `@lang pt-BR` | Use `en` para controles em inglês. A tradução da obra cabe ao autor. |
| `@art capa.webp` | Imagem em assets do livro, em PNG, JPEG ou WebP. Dentro de uma passagem, substitui a imagem geral naquela cena. |
| `@audio mar.mp3` | Trilha MP3 ou OGG em assets. A reprodução depende da ação do leitor. |

Use apenas o nome do arquivo. O leitor incorpora a mídia para uso offline. O tamanho da edição cresce com os arquivos. O exemplo da bilheteria usa a ilustração interna `@art @bilheteria`.

**Distribuição pública**. Entregue o HTML diretamente ou extraia o ZIP estático em uma hospedagem. Ambos contêm a história completa.

**Distribuição com acesso restrito**. Extraia o ZIP **Leitor privado · Node** em diretório privado do servidor, configure `READER_ACCESS_CODE` no ambiente e execute `node server.mjs`. Ajuste `HOST` e `PORT` conforme o README do pacote. Exponha apenas o serviço via HTTPS. Mantenha o ZIP e a pasta de dados fora da raiz pública. Após autenticação o navegador recebe a obra completa.

**Migração de partidas**. Guarde a edição original. Em **Partidas**, baixe o JSON e copie o **Código da edição**. Na nova fonte, acrescente `@accept` seguido de espaço e do código antigo de 64 caracteres hexadecimais minúsculos. Exporte a nova edição e importe o JSON com confirmação. O leitor tenta reconstituir o percurso pelas cenas, rótulos e destinos, incluindo chamadas e retornos. Mudanças nas regras podem alterar resultados. Uma rota ausente ou ambígua, ou um save sem o histórico necessário, impede a migração. Teste antes de distribuir.

## 11. Formato da obra e publicação em papel

**Decisão de produto.** Cada obra nova tem um manuscrito principal. `format` define a navegação e os arquivos. `bookKind` continua distinguindo ficção e não ficção para o trabalho editorial. Um livro linear usa capítulos. Um livro-jogo usa passagens. Ambos compartilham a biblioteca e as ferramentas editoriais do Writer. A edição física e a digital são saídas da mesma fonte interativa.

**Ponto de partida.** Já existiam compilador, simulador, Plot, editor visual, auditoria, proposta por MCP, leitor digital e prova manual A5. A criação ainda gerava capítulos para todos. A prova manual deixava a execução das regras a cargo do leitor e não calculava referências de página.

**Plano executado nesta etapa**

1. Persistir o formato em book.json e expor na biblioteca, na abertura e na API. Proteger o formato em edições de metadados. Preservar acesso a manuscritos anteriores.
2. Criar uma adaptação independente, copiando o texto dos capítulos em sequência e mantendo a origem intacta. Diferenciar explicitamente formato e gênero.
3. Abrir o editor de passagens diretamente, organizar controles por tarefa, explicar seletores e fornecer um caminho guiado até a primeira publicação.
4. Percorrer estados com o runtime existente. Criar uma seção numerada por estado necessário e resolver idas, voltas e finais. Recusar adaptações inexatas. Oferecer ordem editorial e distribuição embaralhada reproduzível.
5. Paginar em A5, calcular referências após as quebras, gerar PDF navegável, prévia e conferência editorial. Manter a prova com ficha para revisão manual.
6. Verificar criação, adaptação, compatibilidade, contagem, regras e exportação, incluindo rotas cíclicas e textos longos.

### Contratos da biblioteca

- `POST /api/books` aceita `format` igual a `linear` ou `interactive`. A ausência do campo na criação mantém o padrão linear para clientes anteriores. A criação de volumes em coleções também aceita os dois formatos.
- A obra linear começa com um capítulo. A interativa começa com `narrative.ghost` vazio, sem partes nem capítulos artificiais. O cartão na biblioteca informa passagens e palavras de prosa. `bookKind` determina elenco ou conceitos independentemente do formato.
- Para uma cópia, envie `format: "interactive"` e `adaptFrom` com o ID da obra linear. O servidor usa a ordem editorial, cria uma passagem por capítulo salvo, liga cada uma à próxima e marca a última como final. Guarda `adaptedFrom` no destino. Os IDs das passagens são novos. Arquivos de mídia, elenco e alterações futuras ficam separados. Revise marcação de capítulos e referências após a cópia.
- A troca de formato por atualização de metadados é rejeitada. O serviço de capítulos recusa escrita em livro-jogo. A API narrativa e as ferramentas MCP de narrativa recusam livros explicitamente lineares.
- A abertura de uma obra antiga sem formato verifica se existe manuscrito interativo. O cliente também verifica rascunhos locais. Nenhum conteúdo antigo é convertido ou apagado automaticamente.

## 12. Publicar o livro físico

1. Defina o começo e a sequência editorial com **Subir** e **Descer**. As escolhas apontam para IDs estáveis. Ao trocar a primeira cena, confira o novo ponto de entrada e a herança de atos. Para uma volta fixa use o destino desejado. Para uma visita com origem variável, marque **Chamar** e crie uma escolha **Retornar** no destino.
2. Jogue uma rota, confira os finais e resolva avisos em **Auditoria**. Em **Publicar → Livro impresso**, escolha **Ordem do manuscrito** ou **Embaralhar**. A primeira seção permanece 1. Uma mesma semente e fonte reproduzem a mesma numeração.
3. Mantenha **Contínua (livro)** para que uma seção possa começar no espaço livre e continuar na página seguinte. **Começar cada seção em nova página** deixa espaço em branco intencionalmente. Em **Ajustar diagramação**, configure a obra e salve. O estúdio refaz a paginação e os destinos. Em **Ver PDF paginado**, confira o mesmo arquivo entregue em **Baixar PDF · A5**.
4. Siga os links na conferência de rotas, use **Voltar** ou **Recomeçar** e confira as variantes no **Índice de conferência**. Essa tela mostra a sequência lógica. O PDF contém a paginação final, folha de rosto, instruções, seções e referências clicáveis como “Vá para a seção 13 · p. 6”. Baixe novamente depois de editar o texto ou a ordem. Inserir páginas no miolo depois da exportação pode invalidar a numeração.
5. Confira as passagens e escolhas sem acesso. Elas ficam fora do PDF e são listadas no estúdio. Se um estado acessível impedir a chegada a qualquer final, a edição é interrompida. Um ciclo com saída é permitido.

### Diagramação do livro-jogo

A configuração é a do livro, salva em `book.json`. **Diagramação** inclui família, corpo em pixels, entrelinha, intervalo entre parágrafos, recuo e alinhamento. A aba **Dados** permite escolher o modelo de página. O exportador adapta as margens laterais, os fios, o cabeçalho e a posição do fólio dos seis modelos ao A5 numerado. O cabeçalho usa o título da obra para evitar spoilers.

O modelo Editorial Clássico usa 13,5 mm de margem de cada lado e 121 mm de largura de texto. O padrão do Writer é Newsreader a 15 px (11,25 pt), entrelinha 1,38, recuo 24 px e intervalo de 8 px. Para uma composição de romance mais densa, altere apenas o intervalo para **0 px**. As quebras de parágrafo permanecem identificáveis pelo recuo. Linhas vazias no arquivo separam parágrafos sem criar espaço adicional na impressão. Negrito e itálico simples são preservados.

As [fontes latinas locais](../server/fonts/README.md) ficam incorporadas ao PDF. O [compositor](../server/core/gamebook-typesetter.ts) limita a expansão dos espaços entre palavras na justificação. O PDF usa medição própria sem hifenização automática. A conferência de rotas no estúdio permite testar as decisões em uma tela de largura variável. Para avaliar quebras e paginação use o próprio PDF. A prova manual em HTML depende das fontes e do mecanismo de impressão do navegador.

### Implementação e limites

- [Percurso](../narrative/analysis.ts) e [numeração](../narrative/paper.ts) usam o mesmo runtime do leitor digital. O percurso reúne estados equivalentes de execução. Distingue valores, chamadas, escolhas consumidas e eventos. Marcos e notas editoriais ficam fora. O efeito de uma decisão aparece no destino, sem exigir contabilidade do leitor. O PDF representa uma partida nova, sem legado importado.
- O **núcleo editorial comum** fica em `@ghost/docs`. A função `createPageFlow` controla a altura disponível por página, a reserva de espaço para grupos, o descarte do intervalo inicial e a quebra de página. O paginador de blocos medidos no DOM e o [adaptador de linhas do livro-jogo](../server/core/gamebook-pagination.ts) usam essa mesma implementação. O formulário de `@ghost/ui` e a [configuração da obra](../src/lib/editorial/layout.ts) usam os mesmos limites, nomes de fontes e regras editoriais. Os padrões do Writer continuam em [book.ts](../src/types/book.ts).
- Os [seis modelos](../src/lib/editorial/page-model.ts) definem margens laterais, largura útil, cabeçalhos, alinhamento e fólio. O [componente React](../src/modules/editorial/page-templates/page-frame.tsx) e o [desenho no PDF](../server/core/pdf-page-frame.ts) aplicam essas regras. O livro comum pode alternar o nome da obra e do capítulo. Uma página de jogo pode reunir várias seções, por isso o título corrente é o da obra.
- A medição continua específica de cada saída. O livro comum mede blocos HTML, cabeçalho, rodapé e notas no navegador. A edição automática usa fontes incorporadas e pontos tipográficos no servidor. Reserva 16 mm em cada extremidade vertical para o cabeçalho e o fólio. A hifenização, a capitular, o posicionamento lateral das imagens e as regras de início de capítulo do navegador não são reproduzidas no PDF do jogo. As quebras entre as duas saídas podem variar.
- O [compositor de seções](../server/core/gamebook-rows.ts) agrupa títulos, pares de linhas e decisões curtas. Reserva largura para o destino antes da paginação. O [exportador](../server/core/gamebook-pdf.ts) escreve a página real e o link interno depois de localizar as seções. A [interface](../src/modules/narrative/Paper.tsx) baixa os mesmos bytes da edição conferida.
- `POST /api/books/:id/narrative` com `source`, `title`, `author` e `paper` produz `pages`, `index`, `unseen`, `untested` e `pdf` em base64. Exemplo do campo `paper` — `{"order":"shuffle","seed":42,"separate":false}`. Use `source` como valor de `order` para a ordem editorial. A semente aceita inteiros de 0 a 4.294.967.295.
- O PDF A5 usa fontes latinas e inclui imagens Markdown centralizadas. Tabelas são convertidas em linhas, links usam o texto visível e notas aparecem ao fim do trecho. A trilha e a arte de fundo são recursos digitais. A exportação recusa caracteres incompatíveis e rolagens de dados. A impressão explora até 10.000 estados e 100.000 transições, com profundidade de até 3.000 passos. Agrupa versões da mesma cena com texto, nota, escolhas e destinos futuros equivalentes, inclusive em ciclos. A edição resultante admite até 3.000 seções, 30.000 ligações, 2,5 milhões de caracteres e 5.000 páginas. Se a obra exceder os limites, reduza as variações ou use a prova com ficha. Confira pontuação e diagramação antes da impressão.

### Atualização dos pacotes

A exportação integral de `@ghost/engine`, `@ghost/docs` e `@ghost/ui` passou na auditoria do Ghost Core. O contrato de observação de ferramentas pertence à camada de agentes. A Mesa aplica sua própria política de limites e coleta de evidências quando inicia uma execução. O Writer pode interpretar o mesmo fluxo de ferramentas sem importar os módulos da Mesa.

1. Em `ghost-core`, execute `pnpm type-check`, `pnpm build` e `node --test packages/engine/tests/*.test.mjs packages/docs/tests/*.test.ts packages/ui/tests/*.test.ts`. O teste `writer-agents.test.mjs` verifica as declarações públicas, o isolamento entre execuções concorrentes e a reserva da última chamada.
2. Execute `pnpm export:writer`. O exportador verifica as dependências do código executável do agente, as declarações distribuídas e o conteúdo dos pacotes. Compara a lista final de arquivos compactados com a lista auditada e só copia os pacotes para `vendor/` depois que todos passam nas verificações. A opção `--editorial-only` atualiza apenas os dois pacotes editoriais quando a engine permanece inalterada.
3. No Writer, execute `pnpm install --no-frozen-lockfile`, confira as integridades dos pacotes atualizados e rode `pnpm test`, `pnpm build` e `pnpm build:reader`. Valide a instalação em diretório temporário com `GW_INSTALL_DIR="$(mktemp -d)" node scripts/install-local.mjs`.

## 13. Estado da implementação

| Área | Entregue | Ainda falta ou exige revisão |
|---|---|---|
| Formatos | Biblioteca, criação, adaptação independente, volumes, persistência, navegação e compatibilidade | Migração em lote de projetos mistos e cópia de anexos na adaptação |
| Autoria | Editor visual, ordenação, ramificação, modelos, ajuda contextual, regras guiadas e Ghost Script | Expressões avançadas ainda são digitadas. Ampliar a autoria sem código e revisar com autores iniciantes |
| Mapa e revisão | Diagrama e árvore, rotas por escolha, cobertura, progresso por ato, etapas, notas, comparação e restauração de fonte | Revisores atribuídos, histórico das notas, edição colaborativa simultânea e teste de usabilidade com equipes |
| Plot e coautor | Marcos, referências do Writer, regras, rotas de contradição e propostas com revisão humana | Propagação bidirecional de alterações no cânone e verificação de coerência literária |
| Engine e auditoria | Execução determinística, histórico, testes, perfis, comparação de revisões e exploração limitada | Não há prova universal de cobertura para contadores ilimitados e aleatoriedade |
| Distribuição digital | Leitor offline, ZIP, serviço privado, mídia e idiomas de interface | Tradução integral da obra, revisão completa com leitores de tela e distribuição pública de um SDK |
| Papel | PDF A5 navegável, seções automáticas, páginas, retornos, variações de estado e prova manual | Diagramação ilustrada, outros alfabetos, regras físicas para dados e pré-impressão profissional com sangria, lombada e validação de gráfica |

### Verificação da leitura interativa

Os [testes de prosa](../tests/narrative-prose.test.ts) cobrem notas de chegada, convergência, retornos, interpolação, notas de rodapé, formatação e imagens incorporadas.

### Evidências de verificação de versões anteriores

Os [testes de formato e papel](../tests/gamebook.test.ts) cobrem isolamento, legado, adaptação, reprodução das decisões, ciclos, escolhas únicas, limites e PDF multipágina. Passaram 108 testes do Writer, 58 do Core e quatro testes de integração da Mesa no Analyst. O fluxo de coautoria foi verificado no Chromium com uma proposta via MCP local, revisão e salvamento, sem chamadas a modelos externos. A comparação no Chromium exercitou os seis modelos com três configurações de parágrafo, reservas de altura, páginas inteiras e quebras explícitas. As 337 páginas do ensaio mantiveram as mesmas divisões de blocos antes e depois da extração do núcleo. A instalação isolada carregou o servidor e gerou um PDF de duas páginas a partir dos arquivos distribuídos. A verificação em Chromium usou biblioteca temporária, criação e adaptação, ajuda, edição visual, prévia, exportação e retomada offline. A conferência de PDFs comparou o texto extraído por pdftotext com as seções compiladas, desconsiderando espaços, estilos e elementos de página. Também verificou as páginas e coordenadas dos links internos com as posições dos números de seção. As cinco obras somaram 1.191 referências com ordem embaralhada, semente 42 e paginação contínua no padrão do Writer.

| Obra | Seções | Páginas | Referências conferidas |
|---|---:|---:|---:|
| A Estação | 4 | 2 | 4 |
| A Bilheteria | 13 | 4 | 18 |
| O Último Faroleiro | 11 | 3 | 10 |
| Os nomes do mar | 983 | 168 | 1.122 |
| A frequência das águas | 38 | 42 | 37 |

## 14. Coautor, skill e MCP

### Para o autor

Abra **Coautor** no estúdio. **Planejar a obra** prepara uma conversa sobre intenção, público, personagens, conteúdo e finais. **Desenvolver a cena** inclui o ID da passagem em foco no editor visual. **Ensinar pela história** pede que o coautor use as fontes do projeto. **Testar as rotas** pede a comparação entre caminhos. Em **Jogar → Ferramentas de teste**, **Revisar rota com o coautor** inclui semente e índices da partida reproduzível. Os atalhos preparam um pedido editável. Confira o contexto, o provedor e a mensagem antes de enviar.

O agente pode trabalhar com prosa extensa. Experimente [A frequência das águas](../examples/a-frequencia-das-aguas.ghost). O conto tem três atos, dez passagens e quatro finais. Você pode [jogar no navegador](https://colabcolibri.github.io/ghost-writer/published/gamebooks/a-frequencia-das-aguas.html) ou [baixar o PDF numerado](https://colabcolibri.github.io/ghost-writer/published/gamebooks/a-frequencia-das-aguas.pdf). A edição A5 publicada anteriormente tem 38 seções. A geração local agora reúne caminhos equivalentes em 22 seções. Em **Publicar**, abra **Por que tantas seções?** para ver quantas versões cada cena exige. Em uma rota, Lia ouve uma gravação antiga e precisa decidir se reconhece publicamente o trabalho de Bento. Em outra, os registros da balsa revelam a diferença entre embarques e pessoas distintas. As duas convergem na cozinha e na cabine. A cena comum muda conforme a memória do leitor. As notas do Plot e os testes ficam fora da edição digital.

Um pedido para testar no coautor:

> Compare a chegada à cabine por oficina e por barco. Leia a cena completa, identifique o que Lia pode saber em cada caso e verifique se o diálogo respeita os acordos com Bento. Avalie se a pesquisa é explicada pela ação da cena. Mostre os caminhos que você reproduziu antes de sugerir qualquer mudança.

### Para implementação e manutenção

- O Writer mantém um coautor principal. O [seletor](../server/core/coauthor-harness.ts) lê o formato persistido e usa [gamebook](../skills/gamebook/SKILL.md) por padrão, inclusive em não ficção. Uma skill explícita tem precedência. O contrato de edição interativa permanece ativo. Projetos mistos antigos usam a visão narrativa. Contexto pausado omite o resumo e a seleção automática.
- O contexto inclui revisão salva, foco da interface, até quatro notas de Plot, contagens e indicação de proposta pendente. Um rascunho inválido gera diagnóstico. O agente deve buscar evidências específicas em vez de assumir que conhece o texto integral.
- O [manual](../skills/gamebook/references/manual.md) alimenta a interface, o recurso MCP `gw://guide/gamebook` e a referência da skill. Na conexão global ficam disponíveis os guias públicos. Ler a obra requer o escopo do Writer. A página de documentação do MCP lista a categoria **Livro-jogo & Ghost Script**.
- A [ferramenta de leitura](../server/mcp/tools/narrative.ts) está disponível no catálogo clássico e pode ser combinada com elenco, conceitos, fios e cânone via `gw_execute` no compacto. Para respostas maiores use `gw_action` com paginação. `gw_narrative_propose` é uma operação separada. `dryRun` não grava arquivos. O servidor resolve até 40 substituições literais sobre a mesma revisão e rejeita trechos ausentes, ambíguos ou sobrepostos.
- A validação verifica compilação e explora até 3.000 estados. Falhas de testes e alertas de continuidade são reportados para revisão. O autor decide se aceita, testa ou descarta. A sugestão não altera fichas, cânone, manuscrito salvo ou publicação. As fichas e fontes precisam existir no projeto para servirem de evidência.
- Os [testes do coautor](../tests/gamebook-agent.test.ts) cobrem seleção de skill, manual executável, descoberta, paginação, validação, simulação e isolamento. Eles não medem a qualidade literária de uma resposta de um modelo externo. Ainda cabe avaliar cada provedor com autores, revisar a adaptação de conteúdo e verificar manualmente a voz das personagens em cada rota.

## 15. Árvore, gestão e revisão de uma obra em andamento

### Primeiro percurso de autoria

1. Em **Escrita**, escreva a primeira cena e adicione uma escolha. Para criar um caminho de volta ou reunir caminhos diferentes, selecione uma cena existente como destino. **Criar cena avulsa** permite preparar uma cena antes de decidir como o leitor chegará até ela. Confira as ligações em **Mapa**.
2. Em **Universo e regras → Criar variável**, declare, por exemplo, um número chamado `moedas` com valor inicial 3. Na escolha, abra **Regras da escolha (opcional) → Montar regra**, selecione **Exigir também (e)**, **moedas**, **Pelo menos**, digite 2 e acrescente. Em seguida escolha **Após escolher**, **Remover** e 2. A primeira regra controla o acesso e a segunda desconta o preço. As novas condições agrupam a expressão anterior entre parênteses. Para editar a expressão completa use **Condições e efeitos**. Há opções para números, sim ou não, texto e inventário.
3. **Opções da cena → Duplicar cena** cria um ID novo no fim do manuscrito. Os destinos da cópia continuam apontando aos mesmos IDs. Defina o ato se a posição da cópia exigir. A exclusão exige confirmação e recompilação. Mova outra cena para a abertura antes de excluir a inicial. Resolva escolhas, marcos, expectativas e testes que citem a passagem. Uma mudança de ordem pode afetar atos herdados e o ponto de partida.
4. Abra **Mapa → Caminhos** para seguir as entradas e saídas da cena atual. Os números das escolhas ligam os cartões às opções do painel. Quando várias opções levam à mesma cena, cada uma mantém seu próprio botão de reprodução. Em telas estreitas, siga os caminhos pela lista. **Voltar** refaz a navegação do autor. **Início** seleciona a primeira cena.
   - Em **Diagrama**, arraste o fundo para navegar e os cartões para reposicioná-los. Use **Enquadrar mapa** para ver o conjunto e **Centralizar cena** para ler a seleção. **Filtros** permite restringir o diagrama por ato ou destacar as cenas que consultam e alteram uma variável.
   - Em **Árvore**, expanda ou recolha os ramos. Cada passagem tem uma posição principal. As demais ligações aparecem como referências navegáveis. Ramos desconectados são raízes adicionais. O símbolo ↗ indica uma referência ou ciclo, ↩ indica um retorno e ? uma ligação sem reprodução confirmada. Use a busca por título, ID, ato ou texto, o filtro de dependências, o recolhimento de ramos e **Localizar seleção**. O diagrama permite arrastar os cartões, filtrar atos, ajustar a escala e reordenar. As posições são locais ao navegador.
5. Selecione uma cena para conferir entradas e saídas. **Jogar até aqui** usa a primeira rota encontrada. **Jogar rota** ou ▶ ao lado do ramo reproduz uma chegada pela escolha indicada. Em **Loja compartilhada**, compare as voltas de `loja` para `cais` e `ponte`. Uma linha de retorno pode gerar várias ligações. A auditoria guarda um caminho por par de linha e destino. Outras combinações de memória podem produzir texto diferente. Em **Jogar → Percurso**, volte a uma ocorrência específica, mesmo numa cena repetida. Depois de alterar variáveis manualmente, reinicie para registrar testes.
6. **Criar teste** grava a semente, os índices das decisões, o destino e os valores esperados após as declarações globais. Confira a auditoria, salve, altere uma condição e rode de novo. Em **Auditoria**, abra o mapa das cenas sem visita, a linha das decisões sem teste ou a partida com o problema. A publicação sinaliza testes e cobertura pendentes. Se uma escolha causar erro aritmético, a auditoria aponta a linha, preserva a reprodução até a origem e continua explorando as alternativas válidas.

### Gestão editorial

Salve a fonte para consultar ou registrar as revisões. **Revisão** conta palavras de todas as variantes de prosa, passagens, finais, alertas e aprovações por ato. As palavras representam trabalho escrito. O volume de texto de uma leitura individual depende das escolhas. Use os filtros por ato, etapa, cena vazia, falta de visita, escolha sem teste e alerta. A nota e a etapa são gravadas pelo botão **Salvar revisão**. O rascunho do manuscrito e a revisão editorial têm ações de salvamento separadas.

A passagem começa como **Rascunho**. Marque **Em revisão** durante a leitura e **Aprovada** depois de verificar texto, entradas, escolhas e consequências. O total de aprovações exclui revisões desatualizadas. Mudanças na cena, em regras globais, valores iniciais, entrada da obra, marcos e expectativas pedem nova leitura. A nota anterior é mantida. Mudar apenas números de linha ou acrescentar testes não invalida a aprovação. Uma alteração de prosa em uma cena anterior ainda pode exigir revisão humana da cena seguinte. O autor decide quando publicar.

### Histórico, persistência e integração

- Na escrita visual, uma pausa de 1,5 s salva a história válida. Confira **Salvo** antes de sair. Código, recuperação de cópias, modelos e importações exigem salvamento explícito. Uma proposta pendente, revisão em edição, erro ou execução do coautor suspende a gravação automática.
- **Citar trecho** inclui a seleção literal no próximo pedido. **Escolher cenas** inclui títulos e IDs para o coautor consultar o texto salvo. Em livros lineares, use **Citar trecho no chat** ou **Escolher capítulos**. Remova itens antes de enviar se necessário. Pausar o contexto exclui essas referências do envio.
- **Pedir à IA** permite conversar, propor ou preparar uma edição direta da cena. Só envie o pedido de edição direta se quiser autorizar a gravação. Para uma sugestão pendente use **Revisar proposta** no chat do estúdio ou **Versões**.
- **Conversas → Conversas salvas** lê o histórico do servidor, por biblioteca e obra. Abra a obra no navegador original para importar conversas antigas. Consulte [onde ficam os dados e como recuperar uma conversa](recuperacao-coautor.md).
- **Salvar** atualiza o livro. O navegador guarda uma cópia de segurança por sessão. Ao recarregar a mesma aba com a mesma versão do livro, a edição continua automaticamente. **Voltar ao livro salvo** pede confirmação. Cópias antigas ou de outras abas ficam em **Versões → Cópias locais**. Fechar a janela mantém a cópia. **Continuar escrevendo** abre a cópia sem gravar no livro. Se o livro mudou, confira as cenas antes de substituir o texto inteiro. Não há fusão automática. A recuperação depende do espaço e das permissões do navegador.
- Em **Versões → Versões salvas**, escolha uma versão pela data de arquivamento. Compare o intervalo alterado, baixe a fonte ou restaure como rascunho. Use **Desfazer** para voltar ou **Salvar** para efetivar a restauração. O recurso também permite recuperar uma fonte com erro de compilação.
- No endpoint da obra `/api/books/:id/narrative`, GET com `?history` lista revisões anteriores. GET com `?history=<hash>` lê uma fonte com integridade verificada. Antes de substituir um texto não vazio, o Writer arquiva a versão anterior comprimida em `.narrative-versions`. Um conteúdo repetido tem um único arquivo. A retenção ainda não tem limite automático. Faça backup da pasta do projeto, incluindo mídias e arquivos ocultos.
- GET com `?board` retorna a revisão e o quadro. PATCH recebe `revision`, `version`, `id`, `stage` e `note`. As etapas internas são draft, review e approved. O servidor valida os campos e as duas revisões sob o bloqueio da obra. Conflitos retornam 409. As notas ficam em `narrative.review.json`, separadas da fonte e das publicações. A restauração de texto não restaura anexos, notas nem partidas.
- O coautor lê as notas salvas em `gw_narrative` com modo `review`. O modo `routes` oferece as ligações e caminhos para simulação em `play`. Os dois aceitam `passageId` e paginação. Por padrão, o agente propõe mudanças de fonte para aceite humano.

### Evidências e limites

Os [testes da gestão](../tests/narrative-management.test.ts) cobrem histórico corrompido, conflito entre revisores, invalidação de aprovação, proteção de referências, variáveis guiadas, ciclos e retornos reais. Em Chromium com biblioteca temporária, o teste percorreu o retorno da loja à ponte, criou um teste com variáveis, aprovou e alterou a cena, conferiu a nota, restaurou uma versão e abriu uma nova ramificação. Em duas abas, o segundo salvamento recebeu 409. Após recarregar, foi possível recuperar a segunda cópia sem alterar a primeira no servidor. Também carregou o conto e a obra de 100 passagens na árvore e no quadro. A largura de 390 px não apresentou transbordamento horizontal no quadro desses exemplos.

Para repetir a [medição do núcleo](../scripts/benchmark-narrative.mjs), execute `node scripts/benchmark-narrative.mjs` no Writer. Em uma medição local com Node v26.13.1, uma cadeia sintética de 2.000 passagens, 1.999 escolhas e 2.002.659 caracteres levou 13,8 ms para compilar, 71,5 ms para explorar e 1,1 ms para montar a árvore de dados. A reprodução completa levou 3,3 ms. A última escolha levou em média 0,010 ms em mil repetições. A variação de heap observada na busca e árvore foi de aproximadamente 58,5 MB. O JSON com semente e índices ocupou 4.017 bytes, sem metadados e sem a trilha portátil. Essa amostra mede o núcleo em uma máquina, sem DOM, mídia ou explosão de estados.

A exploração padrão usa até 3.000 estados e 30.000 transições por semente. As simulações adicionais usam 24 sementes e quatro perfis. Busca parcial, ausência de rota observada e impossibilidade comprovada têm significados distintos. Ainda exigem avaliação as histórias com contadores sem limite, a recuperação em navegadores com quota esgotada, a experiência com leitor de tela, a qualidade literária de cada provedor e a prova de gráfica.

### Edição delegada pelo MCP

Como autor, posso pedir uma proposta, mandar salvar uma edição específica ou solicitar uma prova local da obra. Os dois catálogos seguem o [contrato do MCP](../server/mcp/README.md#livro-jogo-e-ghost-script). O [manual](../skills/gamebook/references/manual.md) contém exemplos de chamadas e o [coautor](../server/core/coauthor-harness.ts) recebe as instruções mesmo quando outra skill está ativa.

- A proposta continua como padrão. Para salvar diretamente, o agente envia a revisão de origem e o identificador do conteúdo validado no ensaio. O identificador verifica a correspondência do texto. A instrução de exigir pedido explícito pertence ao agente. A API confere escopo, revisão, compilação, testes e proposta pendente.
- O agente pode ler o histórico e simular propostas sem substituir a obra. As notas privadas têm controle de versão próprio e a aprovação permanece com o autor. O estúdio consulta alterações ao fim do turno e ao recuperar o foco, preservando a escrita e a revisão locais.
- O MCP usa o [mesmo serviço de edição](../server/core/narrative-edition.ts) do POST do estúdio. O agente pode gerar o PDF e consultar o índice de páginas, conferir o HTML e preparar os dois pacotes ZIP. Gravar gera uma nova cópia local. Distribuição externa e descarte de propostas ficam com o autor.

### Continuidade da história

Em **Enredo → Continuidade da história**, abra um fio para conferir o que aconteceu em cada volume. Clique no título de uma cena da obra atual para editar o texto. Use **Editar fios e fatos** para registrar uma causa ou vincular um fato confirmado. Veja o [fluxo entre volumes e as ferramentas do coautor](recuperacao-coautor.md#continuidade-entre-conversas-e-volumes).

Quando causa e consequência pertencem ao livro-jogo atual, **Jogar rota pelas duas cenas** reproduz uma rota que o simulador percorreu nessa ordem. A existência de uma rota comprova que é possível visitar as duas cenas nessa sequência. A relação narrativa depende da decisão do autor. Se nenhuma rota testada demonstrar a sequência, confira condições, escolhas e retornos. O simulador examina uma amostra limitada e pode não ter alcançado o caminho certo.

Os vínculos editoriais não alteram a partida. Use as regras de continuidade para testar valores de variáveis, itens e condições de chegada.
