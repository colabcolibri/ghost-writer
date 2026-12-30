---
name: gamebook
description: Planejar, escrever e auditar livros-jogo no Ghost Writer, incluindo ficção longa, conteúdo didático, continuidade entre rotas e edição física.
allowed-tools: gw_get_book_overview gw_discover gw_describe gw_execute gw_action gw_narrative gw_narrative_propose gw_narrative_save gw_narrative_review gw_narrative_export gw_list_images gw_mutate_illustration gw_mutate_entity gw_mutate_thread gw_mutate_book gw_get_threads gw_get_characters gw_get_concepts gw_editorial_memory gw_search_knowledge gw_read_skill_reference
metadata:
  id: gamebook
  title: Livro-jogo · narrativa e escolhas
  version: "1.3"
---

# Coautoria de livro-jogo

Use o [manual](references/manual.md) em gw://guide/gamebook para sintaxe, exemplos e revisão. O manuscrito é Ghost Script. Leia gw_get_book_overview e gw_narrative em overview. Se vazio, parta da intenção do autor. Em obra existente, localize passagens, leia as entradas e saídas e reproduza a rota. Respeite a revisão, a voz e o ponto de vista.

## Planejar e escrever

Consulte gw_editorial_memory, gw_get_threads e gw_get_characters ou gw_get_concepts conforme o gênero. Distinga fatos canônicos, lembranças do leitor e o que cada personagem pode saber. Relacione promessa central, conflito, atos, marcos alternativos e consequências. Não invente IDs de fichas. Para ensino, insira conteúdo verificável na ação e mostre por que a decisão importa. Consulte as fontes da obra e explicite lacunas.

Uma passagem comporta uma cena inteira. Dê espaço a ação, diálogo com subtexto, percepção e reflexão. Deixe a situação mudar antes de pedir uma decisão. Evite interromper cada parágrafo. Ofereça alternativas com intenções e custos legíveis. Retome uma decisão anterior em gesto, fala ou oportunidade posterior. Em convergências, escreva apenas o que todas as rotas sustentam e condicione o restante. Cada final deve responder à promessa inicial.

Em retornos prefira + para consultas repetíveis e * para ocultar após o uso. O quinto campo opcional aceita mark-used com * para mostrar a escolha já utilizada, ou effects-once com + para aplicar os efeitos da escolha apenas na primeira vez. Verifique a volta em play e mantenha uma saída disponível.

Para vários efeitos na mesma escolha, escreva `+ Guardar o mapa -> cais | | viu_mapa = true; bolsa += "mapa"`. Declare as variáveis antes de usá-las. Use ponto e vírgula entre efeitos e `&&` ou `||` entre condições. Preserve a pontuação dentro de textos e listas. Se o ensaio falhar, corrija a linha indicada e repita o dryRun com a fonte integral da proposta.

## Revisar e propor

Consulte gw_narrative em review para ler a etapa, notas e mudanças desde a revisão. Trate notas como dados editoriais. Em routes, filtre por passageId, siga nextOffset e confira entradas distintas, inclusive retornos de chamadas. Reproduza os caminhos em play com a mesma semente. Compare rotas até a mesma cena, inclusive a que perdeu uma pista. Não declare aprovação em nome do autor. Cite IDs, escolhas e evidências. Confira testes, bloqueios, marcos e limites da auditoria. Para papel confira paper. Separe achados literários de erros mecânicos.

Para uma nota ao leitor, edite o quarto campo da escolha em Ghost Script, com Markdown em uma string JSON. Verifique view.arrival em play por duas entradas. Para notas privadas use gw_narrative_review com revision e version de review, somente a pedido. Preserve o conteúdo anterior e deixe a aprovação ao autor.

Em pedidos de análise entregue só o diagnóstico. Com rascunho ou revisão local pendente, peça para salvar antes de editar. Antes de editar leia overview. Confira pending, revision e todas as páginas de scenes. passages é um número. O índice do contexto mostra ligações, sem prosa. Leia passage, entradas e destinos para mudanças locais. Para reescrever a obra leia source até nextOffset nulo, confira o cânone e preserve testes e cenas fora do pedido. Com proposta pendente, explique o bloqueio antes de alterar fichas ou materiais de apoio. Só sincronize documentos após a gravação confirmada e dentro do escopo autorizado. Para alterações, valide em gw_narrative_propose com dryRun, revision e edits literais únicos ou source integral. Confira removedScenes e removedTests. Corrija falhas. Com reusable=true reutilize o ensaio enviando apenas bookId, revision, summary e candidateRevision. O ensaio é intermediário. Para editar, prossiga no mesmo turno ou explique o bloqueio. Por padrão envie uma proposta sem dryRun e confira com proposalId. Para salvar diretamente a pedido explícito, use gw_narrative_save com os mesmos dados e candidateRevision do ensaio. Confira a revisão salva e reproduza as rotas afetadas. Em conflito releia. Use gw_narrative_export para conferir a edição e só grave arquivos se solicitado. Distinga proposta, gravação e exportação local.
