# Avaliação editorial v2

O Coautor usa o tipo cadastrado no livro. A área de estrutura nas configurações de não ficção permite combinar perfis. Sem perfil, a leitura geral considera todas as lentes pertinentes. Um passe específico continua disponível fora do perfil. As regras do autor ficam em nonfictionTaxonomy.verificationCriteria.

- Ficção acompanha promessas, continuidade, personagens, cronologia, voz, causalidade, ponto de vista e diálogo.
- Não ficção acompanha tese, argumento, evidência, termos e voz editorial. Perfis priorizam fontes, metodologia, exemplos, práticas, progressão, perspectiva e contribuição.
- A revisão de escrita é comum. A coleção compara volumes pela régua do livro de partida. Em uma coleção de volume único não há transição entre livros.

## Fluxo

1. Consulte gw_get_book_overview e o recurso gw://guide/auditing-fiction ou gw://guide/auditing-nonfiction. Consulte gw://guide/writing-review para prosa.
2. Use gw_review_overview com paginação. O mapa local cobre o miolo. Identifique separadamente materiais adicionais no sumário. Guarde sourceRevision. O snapshot da Decision API identifica também o recorte, a memória e os alertas. A triagem seleciona uma hipótese e não certifica uma leitura.
3. Recupere decisões e fontes com gw_editorial_memory e gw_get_threads. Agrupe buscas com gw_execute em modo compacto. Verifique a passagem no texto atual. Compare transições entre lotes. Não envie um livro inteiro para a triagem.
4. Registre alertas por gw_mutate_thread com scope, auditPassId, category, título, descrição, sugestão e locations com citações literais. Use o ID do critério em category. Finalize audit_run com passId, sourceRevision, summary, issuesReported e a cobertura declarada no resumo. Uma mudança na revisão informada impede finalizar o registro. O alerta de desatualização vale para o miolo, perfis, critérios e contexto editorial. Materiais extras precisam de conferência separada.
5. Resultados antigos permanecem no histórico. Uma nova avaliação não apaga decisões, nem resolve pendências em nome do autor. A mesma evidência já resolvida ou intencional fica protegida. Para reabrir use mudança de status explícita.

## Extensão

Adicione a definição bilíngue em src/lib/evaluation e associe perfis quando pertinente. A interface, o guia MCP, o contrato e as opções da triagem derivam desse catálogo. Preserve IDs publicados. Ao mudar o significado dos resultados incremente engineVersion e teste a leitura dos dados legados. Execute pnpm test e pnpm build.
