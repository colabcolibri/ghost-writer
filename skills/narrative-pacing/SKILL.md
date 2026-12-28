---
name: narrative-pacing
description: Análise de ritmo narrativo, tensão dramática, arcos de personagens, cobertura conceitual e sobreposição temática entre capítulos (Ficção e Não-Ficção). Use para diagnosticar capítulos arrastados, buracos de trama ou lacunas de cobertura.
category: Estrutura & Narrativa
allowed-tools: gw_execute gw_review_overview gw_get_book_overview gw_get_chapter gw_get_threads gw_get_characters gw_semantic_search gw_vector_analysis
metadata:
  id: narrative_pacing
  title: Ritmo Narrativo, Arcos & Cobertura Semântica
  version: "2.0"
---

# Ritmo Narrativo, Arcos & Cobertura Semântica

## Quando usar esta skill
Ative ao auditar a estrutura macro do livro, avaliar equilíbrio de densidade/ritmo entre partes, checar fios narrativos em aberto ou identificar sobreposições em livros de Não-Ficção.

## Procedimento obrigatório
1. **Mapeie a arquitetura global**: use `gw_review_overview` e examine contagens e repetições. Em modo compacto agrupe leituras com `gw_execute` e devolva só os sinais necessários.
2. **Em Ficção**:
   - Consulte `gw_get_characters` e `gw_get_threads` para verificar arcos ativos, promessas narrativas (setups) sem resolução (payoffs) e consistência temporal.
   - Avalie variação de ritmo (cenas de ação/conflito vs. respiro/reflexão) e ganchos de abertura/fechamento de capítulo.
3. **Em Não-Ficção**:
   - Se a análise exigir cobertura conceitual e houver índice disponível, execute `gw_vector_analysis` para obter cobertura determinística de conceitos, conceitos descobertos e sobreposições entre capítulos antes de opinar.
   - Use `gw_semantic_search` para localizar onde um tema já foi explicado em outros capítulos e evitar repetição didática.
4. **Entregue diagnóstico acionável**: aponte capítulo exato, problema observado e ajuste concreto (cortar, fundir, antecipar ou aprofundar).

## Anti-padrões (evitar)
- Criticar ritmo sem olhar a contagem real de palavras e a função estrutural do capítulo na parte.
- Fazer auditoria de Não-Ficção no "achismo" sem antes rodar `gw_vector_analysis`.
