# Manual de coautoria de livros-jogo

O Writer lê a obra salva. Salve a escrita antes de pedir uma proposta. O painel do coautor prepara pedidos que você pode editar antes de enviar. Para experimentar sem iniciar uma obra do zero, abra o modelo **A frequência das águas**.

## Do enredo à passagem

1. Defina de quem é a história e qual pergunta o final vai responder. Identifique a voz, o leitor e o que precisa ser compreendido, sentido ou decidido.
2. Em cada ato registre o que a personagem deseja, o que a impede e o que ela descobre. Verifique as fichas e os fios. Uma pessoa pode mentir sem que o fato canônico mude.
3. Dê a cada cena o espaço de que ela precisa. Um trecho pode ter várias páginas, um diálogo interrompido, uma demonstração ou uma lembrança inteira. Se o leitor ainda não tem motivos para preferir um caminho, desenvolva a cena antes de oferecer escolhas.
4. Planeje o que muda imediatamente e o que volta mais tarde. Uma promessa pode alterar a forma como alguém recebe o protagonista três cenas depois. Em duas rotas que chegam ao mesmo lugar, confira quem está presente, quem ouviu cada revelação e quais alternativas ainda existem.
5. Se o livro ensina um conteúdo, dramatize uma dúvida concreta. Deixe o leitor observar, decidir e perceber o efeito. Diferencie o que foi demonstrado do que é hipótese. Compare com fontes do livro antes de transformar uma afirmação em regra.

## Ghost Script em uma cena curta

```text
@plot Quem pode contar a história de alguém que ainda está vivo?
@var consentiu = false
@goal conversa | cozinha,carta | Ouvir a posição de Rosa
@expect radio | consentiu | O nome só pode ir ao ar com autorização
@test aberta | 1 | 0,0 | radio | consentiu
@test privada | 1 | 1,0 | arquivo | !consentiu

:: sala | O gravador
@act I · O pedido
Rosa virou o gravador de costas para a parede. Disse que assim era mais fácil.
+ Perguntar se ela quer gravar -> cozinha
+ Entregar papel e esperar do lado de fora -> carta

:: cozinha | Duas xícaras
— Pode dizer meu nome. O dele, não.
+ Respeitar o acordo -> radio | | consentiu = true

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

O fragmento demonstra a gramática. O tamanho das cenas depende do projeto. Antes da primeira passagem, declare variáveis e regras. Em uma escolha, os campos separados por barra vertical são destino, condição opcional e efeitos opcionais. A seta separa a intenção do destino. Use + para repetir e * para uma vez. Uma linha de prosa que começa com um comando pode ser escapada com barra invertida. Termine cenas sem saída com @finish.

- @var nome = false, @var moedas = 2 ou @var cor = "azul". @set bolsa = [] cria inventário. Use bolsa has "mapa" e bolsa += "mapa".
- Use !, &&, || e parênteses nas condições. Escreva {{moedas}} para mostrar um valor. @do aplica efeitos ao entrar. @event dispara uma vez e @every até uma vez por chegada.
- Uma escolha para @call loja guarda a origem. @return volta sem repetir os efeitos de entrada. @local inicia um valor próprio a cada chamada.
- @goal aceita IDs alternativos separados por vírgula e uma condição final opcional. @expect verifica uma condição ao chegar e aceita um último campo opcional como character:rosa, thread:segredo ou canon:acordo. Confira previamente o ID no Writer. Uma expectativa editorial sinaliza problemas. Para impedir a escolha use uma condição nela.
- @test contém ID, semente, caminho, destino e condição final opcional. O primeiro índice é 0. Conte também opções ocultas. Adicione uma rota por consequência importante e um contraexemplo.

## Ferramentas MCP

O Coautor usa o livro em foco. Em modo clássico chame as ferramentas diretamente com bookId. Em modo compacto localize com gw_discover, consulte gw_describe e chame gw_action com name e args. Para cruzar leituras curtas, use gw_execute com até seis reads. Nele, listas de personagens e conceitos ficam em items. Em chamadas diretas, o resultado é a própria lista. Propostas ficam fora de gw_execute. O catálogo compacto pode preencher bookId com a obra atual.

```json
{"reads":[{"name":"gw_narrative","args":{"mode":"overview","limit":5}},{"name":"gw_get_threads","args":{"section":"canon"}}]}
```

Modos de gw_narrative

- overview mostra o início, a revisão e um índice paginado. search busca query, inclusive em rascunhos com erro. Siga nextOffset até null. Em ambos os casos o deslocamento conta itens.
- passage recebe passageId. source lê o manuscrito. Em ambos, offset e limit contam caracteres e a leitura padrão tem 6.000. Nunca use uma página como se fosse a obra inteira. Se mudar a revisão, leia de novo.
- review lista etapa, nota e indicador stale por passagem salva. Se stale for verdadeiro, peça nova leitura antes de contar a aprovação. As notas pertencem à equipe editorial. Não as inclua no livro. A decisão de aprovação é do autor em Gestão.
- routes mostra as ligações de entrada e saída de passageId. Use from, to, line e kind para distinguir escolhas e retornos. O campo path, quando presente, reproduz um percurso até o destino, incluindo a escolha. Compare também o prefixo sem o último índice para ler o momento da decisão. Um retorno sem rota observada aparece como @return. Use a mesma seed em play. A ausência de path exige investigação.
- review e routes aceitam passageId opcional e paginação por offset e limit, com cinco itens por padrão e até dez por chamada. Siga nextOffset até null. Verifique a revisão entre consultas.
- plot mostra condições, variáveis, eventos e vínculos. audit traz routes por ID, issues com caminhos, testes e truncated. Use play com path e seed para confirmar o que aparece de fato. Refaça os prefixos da rota quando precisar conferir transições.
- paper verifica a expansão do grafo para papel. A paginação e os caracteres ainda precisam ser conferidos em Publicar jogo. Dados e expansão excessiva podem impedir a edição automática.

Para ajustar uma passagem já salva, chame gw_narrative_propose. O exemplo abaixo usa uma revisão ilustrativa que deve ser substituída pela recebida. Os trechos são literais, únicos e sem sobreposição. Todas as substituições se referem à mesma revisão. Para uma história nova forneça source integral em vez de edits.

```json
{"name":"gw_narrative_propose","args":{"revision":"REVISÃO_SALVA","summary":"Preservar a voz de Rosa na despedida","edits":[{"find":"Ela me corrigiu da cozinha.","replace":"Da cozinha, Rosa fez questão de soletrar o sobrenome."}],"dryRun":true}}
```

O ensaio compila e audita sem gravar. Revise avisos e testes. Para criar a proposta, repita com dryRun false. Há uma vaga por livro. Em **Escrita → Ver propostas**, compare as mudanças, teste no rascunho e salve se aprovar. Depois descarte a proposta pendente. Um conflito exige leitura da revisão atual. Uma busca parcial nunca comprova que todas as rotas funcionam.
