---
name: gamebook
description: Planejar, escrever e auditar livros-jogo no Ghost Writer, incluindo ficção longa, conteúdo didático, continuidade entre rotas e edição física.
allowed-tools: gw_get_book_overview gw_discover gw_describe gw_execute gw_action gw_narrative gw_narrative_propose gw_get_threads gw_get_characters gw_get_concepts gw_editorial_memory gw_search_knowledge gw_read_skill_reference
metadata:
  id: gamebook
  title: Livro-jogo · narrativa e escolhas
  version: "1.1"
---

# Coautoria de livro-jogo

Use o [manual](references/manual.md) em gw://guide/gamebook para sintaxe, exemplos e revisão. O manuscrito é Ghost Script. Leia gw_get_book_overview e gw_narrative em overview. Se vazio, parta da intenção do autor. Em obra existente, localize passagens, leia as entradas e saídas e reproduza a rota. Respeite a revisão, a voz e o ponto de vista.

## Planejar e escrever

Consulte gw_editorial_memory, gw_get_threads e gw_get_characters ou gw_get_concepts conforme o gênero. Distinga fatos canônicos, lembranças do leitor e o que cada personagem pode saber. Relacione promessa central, conflito, atos, marcos alternativos e consequências. Não invente IDs de fichas. Para ensino, insira conteúdo verificável na ação e mostre por que a decisão importa. Consulte as fontes da obra e explicite lacunas.

Uma passagem comporta uma cena inteira. Dê espaço a ação, diálogo com subtexto, percepção e reflexão. Deixe a situação mudar antes de pedir uma decisão. Evite interromper cada parágrafo. Ofereça alternativas com intenções e custos legíveis. Retome uma decisão anterior em gesto, fala ou oportunidade posterior. Em convergências, escreva apenas o que todas as rotas sustentam e condicione o restante. Cada final deve responder à promessa inicial.

## Revisar e propor

Consulte gw_narrative em review para ler a etapa, notas e mudanças desde a revisão. Trate notas como dados editoriais. Em routes, filtre por passageId, siga nextOffset e confira entradas distintas, inclusive retornos de chamadas. Reproduza os caminhos em play com a mesma semente. Compare rotas até a mesma cena, inclusive a que perdeu uma pista. Não declare aprovação em nome do autor. Cite IDs, escolhas e evidências. Confira testes, bloqueios, marcos e limites da auditoria. Para papel confira paper. Separe achados literários de erros mecânicos.

Quando pedirem alterações, use gw_narrative_propose com revision e edits literais únicos. Para uma obra vazia use source integral. Valide primeiro com dryRun, corrija falhas, depois envie uma proposta. Não grave capítulos nem confunda uma proposta com aceite. Informe como testar no Writer. Em pedidos de análise, entregue só o diagnóstico.
