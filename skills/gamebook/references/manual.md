# Manual de coautoria de livros-jogo

O Writer lê a obra salva. Salve a escrita antes de pedir uma proposta. O painel do coautor prepara pedidos que você pode editar antes de enviar. Para experimentar sem iniciar uma obra do zero, abra o modelo **A frequência das águas**.

## Consultar versões

Em **Versões**, compare o texto salvo com um dos últimos 100 commits do arquivo atual. Para recuperar apenas o manuscrito, abra a versão como rascunho, confira e salve. Isso cria uma nova versão se o texto mudou. As cópias de segurança anteriores ficam em uma lista separada. O histórico geral da coleção inclui outros volumes.

No coautor, consulte `gw_narrative` com `mode=history`. Use o hash completo de `git.items` em `historyCommit` para ler uma versão com `mode=source` ou testar com `mode=play`. Antes de editar, releia a revisão atual. Se houver `gitWarning`, informe que a gravação no disco ocorreu e confira o histórico antes de repetir qualquer operação.

## Do enredo à passagem

1. Defina de quem é a história e qual pergunta o final vai responder. Identifique a voz, o leitor e o que precisa ser compreendido, sentido ou decidido.
2. Em cada ato registre o que a personagem deseja, o que a impede e o que ela descobre. Verifique as fichas e os fios. Uma pessoa pode mentir sem que o fato canônico mude.
3. Dê a cada cena o espaço de que ela precisa. Um trecho pode ter várias páginas, um diálogo interrompido, uma demonstração ou uma lembrança inteira. Se o leitor ainda não tem motivos para preferir um caminho, desenvolva a cena antes de oferecer escolhas.
4. Planeje o que muda imediatamente e o que volta mais tarde. Uma promessa pode alterar a forma como alguém recebe o protagonista três cenas depois. Em duas rotas que chegam ao mesmo lugar, confira quem está presente, quem ouviu cada revelação e quais alternativas ainda existem.
5. Se o livro ensina um conteúdo, dramatize uma dúvida concreta. Deixe o leitor observar, decidir e perceber o efeito. Diferencie o que foi demonstrado do que é hipótese. Compare com fontes do livro antes de transformar uma afirmação em regra.

## Aprendizados e Markdown

Use a barra de formatação em **Texto da cena** e confira **Prévia**. Separe com uma linha em branco títulos, parágrafos, citações, listas, tabelas e destaques. Use hífen nas listas. A imagem `![Legenda](assets/mapa.png)` requer o arquivo no acervo do livro. Uma nota curta pode ser escrita como `^[Fonte ou comentário]`.

Para todos os caminhos, use **Destaque** na prosa. Para uma decisão específica, abra **Nota de chegada** na escolha. No script, escreva `+ Esperar -> resposta | | | "Uma **pausa** pode abrir espaço para outra resposta."`. O quarto campo é uma string JSON. Use `\n\n` entre parágrafos. Não grave ali notas privadas de revisão.

Teste os dois caminhos em **O banco azul**. No MCP, compare `view.arrival` e `view.text` de cada rota em `play`. Confirme que a reflexão aparece antes da narrativa apenas no caminho previsto e some na transição seguinte. Verifique a expansão em `paper`. Em **Jogar**, abra **Ferramentas de teste** para consultar valores e decisões bloqueadas.

## Ghost Script em uma cena curta

```text
@plot Quem pode contar a história de alguém que ainda está vivo?
@var consentiu = false
@set diario = []
@goal conversa | cozinha,carta | Ouvir a posição de Rosa
@expect radio | consentiu | O nome só pode ir ao ar com autorização
@test aberta | 1 | 0,0 | radio | consentiu && diario has "autorização de Rosa"
@test privada | 1 | 1,0 | arquivo | !consentiu

:: sala | O gravador
@act I · O pedido
Rosa virou o gravador de costas para a parede. Disse que assim era mais fácil.
+ Perguntar se ela quer gravar -> cozinha
+ Entregar papel e esperar do lado de fora -> carta

:: cozinha | Duas xícaras
— Pode dizer meu nome. O dele, não.
+ Respeitar o acordo -> radio | | consentiu = true; diario += "autorização de Rosa"

:: carta | O envelope
“Guarde até eu voltar.” A tinta atravessara o papel.
+ Guardar o envelope -> arquivo

:: radio | No ar
@if consentiu
Li o nome de Rosa devagar. Ela me corrigiu da cozinha.
@end
@finish

:: arquivo | Sem transmissão
Escrevi a data no envelope. Deixei o lugar do remetente em branco.
@finish
```

O fragmento demonstra a gramática. O tamanho das cenas depende do projeto. Antes da primeira passagem, declare variáveis e regras. Em uma escolha, os campos separados por barra vertical são ação com destino, condição opcional, efeitos opcionais e nota de chegada opcional. A seta separa a intenção do destino. Use + para repetir e * para uma vez. Uma linha de prosa que começa com um comando pode ser escapada com barra invertida. Termine cenas sem saída com @finish.

- No início da obra use @lang pt-BR ou @lang en e @theme paper, night ou snow. Use @art mapa.png na obra ou na passagem para uma imagem do acervo. Consulte gw_list_images antes de citar arquivos. @audio mar.mp3 no início exige áudio local disponível. Para configurações de página e tipografia consulte gw_get_book_overview e altere layout via gw_mutate_book quando solicitado.
- @var nome = false, @var moedas = 2 ou @var cor = "azul". @set bolsa = [] cria inventário. Use bolsa has "mapa" e bolsa += "mapa".
- Em escolhas, @do, @event e @every, separe os efeitos com ponto e vírgula. A vírgula também funciona. A execução segue a ordem escrita. Em `diario = ["sim", "talvez, amanhã"]`, as vírgulas pertencem à lista e ao texto. Para combinar condições, use `&&` ou `||`.
- Use !, &&, || e parênteses nas condições. Escreva {{moedas}} para mostrar um valor. @do aplica efeitos ao entrar. @event dispara uma vez e @every até uma vez por chegada.
- No editor de escolhas, use **Quando o leitor voltar**. Com `+` a escolha continua disponível se a condição permitir. Com `*` ela desaparece depois do primeiro uso na partida. Para deixá-la visível e desativada, use `* Examinar -> @call pista | | | | mark-used`. Para reler sem duplicar pontos, use `+ Reler -> @call aula | | pontos += 1 | | effects-once`. O quinto campo é opcional. A restrição de efeitos vale para a escolha, não para eventos ou efeitos de entrada da cena. Teste o retorno e garanta outra saída.
- Uma escolha para @call loja guarda a origem. @return volta sem repetir os efeitos de entrada. @local inicia um valor próprio a cada chamada.
- @goal aceita IDs alternativos separados por vírgula e uma condição final opcional. @expect verifica uma condição ao chegar e aceita um último campo opcional como character:rosa, thread:segredo ou canon:acordo. Confira previamente o ID no Writer. Uma expectativa editorial sinaliza problemas. Para impedir a escolha use uma condição nela.
- @test contém ID, semente, caminho, destino e condição final opcional. O primeiro índice é 0. Conte também opções ocultas. Adicione uma rota por consequência importante e um contraexemplo.

## Ferramentas MCP

O Coautor usa o livro em foco. Em modo clássico chame as ferramentas diretamente com bookId. No catálogo compacto do livro-jogo, chame as ferramentas gw_narrative disponíveis diretamente com bookId. Para outras ferramentas ou se receber Tool disabled, consulte gw_describe e chame gw_action com name e args. Para cruzar leituras curtas, use gw_execute com até seis reads. Nele, listas de personagens e conceitos ficam em items. Em chamadas diretas, o resultado é a própria lista. Use gw_action para propostas, gravação, revisão e exportação. O catálogo compacto pode preencher bookId com a obra atual.

```json
{"reads":[{"name":"gw_narrative","args":{"mode":"overview","limit":5}},{"name":"gw_get_threads","args":{"section":"canon"}}]}
```

Modos de gw_narrative

- overview mostra o início, a revisão e um índice paginado. search busca query, inclusive em rascunhos com erro. Siga nextOffset até null. Em ambos os casos o deslocamento conta itens.
- passage recebe passageId. source lê o manuscrito. Em ambos, offset e limit contam caracteres e a leitura padrão tem 6.000. Nunca use uma página como se fosse a obra inteira. Se mudar a revisão, leia de novo.
- review retorna version do quadro e lista etapa, nota e indicador stale por passagem salva. Se stale for verdadeiro, peça nova leitura antes de contar a aprovação. As notas pertencem à equipe editorial. Não as inclua no livro. A decisão de aprovação é do autor em Gestão.
- routes mostra as ligações de entrada e saída de passageId. Use from, to, line e kind para distinguir escolhas e retornos. O campo path, quando presente, reproduz um percurso até o destino, incluindo a escolha. Compare também o prefixo sem o último índice para ler o momento da decisão. Um retorno sem rota observada aparece como @return. Use a mesma seed em play. A ausência de path exige investigação.
- review e routes aceitam passageId opcional e paginação por offset e limit, com cinco itens por padrão e até dez por chamada. Siga nextOffset até null. Verifique a revisão entre consultas.
- plot mostra condições, variáveis, eventos, vínculos e configurações do leitor. Use passageId para uma única cena ou offset e limit para paginar o grafo. audit traz routes por ID, issues com caminhos, testes e truncated.
- Use play com path e seed para conferir a cena. Em trechos longos informe limit e siga nextOffset com a mesma rota. As páginas de view.text contêm a prosa após condições e substituições. Confira view.choices e view.arrival. Para simular valores herdados envie prior apenas com variáveis de @legacy. Refaça prefixos da rota para conferir transições.
- paper verifica a expansão do grafo para papel. Para verificar páginas e caracteres gere uma prova com gw_narrative_export em PDF. Dados e expansão excessiva podem impedir a edição automática.

- history pagina as versões arquivadas. Use historyRevision em source, passage, audit ou play para comparar com o texto atual. proposal informa id, revisão de origem e stale. Use proposalId para ler e simular a sugestão. Nesses modos revision identifica a cópia e savedRevision identifica a obra atual. Releia a fonte atual antes de editar.

## Propor, salvar e revisar

Para ajustar uma passagem já salva, chame gw_narrative_propose. O exemplo abaixo usa uma revisão ilustrativa que deve ser substituída pela recebida. Os trechos são literais, únicos e sem sobreposição. Todas as substituições se referem à mesma revisão. Para uma história nova forneça source integral em vez de edits.

```json
{"name":"gw_narrative_propose","args":{"revision":"REVISÃO_SALVA","summary":"Preservar a voz de Rosa na despedida","edits":[{"find":"Ela me corrigiu da cozinha.","replace":"Da cozinha, Rosa fez questão de soletrar o sobrenome."}],"dryRun":true}}
```

O ensaio compila e audita sem gravar. Se reusable for verdadeiro, use apenas bookId, summary, revision e candidateRevision para aproveitar o mesmo texto. O ensaio fica na memória do processo por até 30 minutos, sujeito a descarte por capacidade ou reinício. Confira removedScenes e removedTests antes de continuar. Revise avisos e testes. Para criar a proposta, repita com dryRun false. Há uma vaga por livro. Em **Revisar proposta**, compare as cenas e escolha **Aceitar e salvar**, **Editar antes de aceitar** ou **Recusar proposta**. Aceitar grava o texto e encerra a proposta, inclusive com ajustes do autor. Um conflito exige leitura da revisão atual. Uma busca parcial nunca comprova que todas as rotas funcionam.

Se o autor pedir “aplique e salve direto”, repita a entrada validada em **gw_narrative_save** com candidateRevision recebido no ensaio. Retire dryRun. Essa operação arquiva o texto anterior. Verifique saved e a nova revision, depois reproduza as rotas alteradas. Com uma proposta pendente, peça ao autor que a revise. Nunca descarte trabalho local ou envie um fragmento como source integral.

Para registrar uma observação privada em Gestão, leia review e preserve o que a equipe já escreveu. O campo note substitui a nota inteira. Informe a etapa draft ou review. A aprovação pertence ao autor. Essa nota fica fora da história. Para um aprendizado visível edite a escolha e confira view.arrival em play.

```json
{"name":"gw_narrative_review","args":{"revision":"REVISÃO_SALVA","version":"VERSÃO_DO_QUADRO","id":"arquivo","stage":"review","note":"Conferir se a decisão de Rosa ficou clara nas duas rotas."}}
```

## Conferir a publicação

Use **gw_narrative_export** com revision salva e format. O padrão gera em memória. Em pdf, consulte pages, index, unseen, untested e nextOffset. Use offset e limit para percorrer o índice. Para conferir o leitor escolha html, para a prova com ficha use proof, para o site estático zip e para o pacote de servidor hosted. A pedido do autor, envie dryRun false para salvar uma cópia local em exports. Informe filePath e explique que a distribuição externa fica a cargo do autor.

```json
{"name":"gw_narrative_export","args":{"revision":"REVISÃO_SALVA","format":"pdf","paper":{"order":"shuffle","seed":42,"separate":false}}}
```
