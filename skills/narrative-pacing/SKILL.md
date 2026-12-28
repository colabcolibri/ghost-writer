---
name: narrative-pacing
description: Ficção, ritmo narrativo, tensão dramática, arcos de personagens e causalidade entre cenas.
category: Estrutura & Narrativa
allowed-tools: gw_execute gw_review_overview gw_get_book_overview gw_get_chapter gw_get_threads gw_get_characters gw_semantic_search gw_vector_analysis
metadata:
  id: narrative_pacing
  title: Ritmo Narrativo, Arcos & Cobertura Semântica
  version: "2.0"
---

# Ritmo Narrativo, Arcos & Cobertura Semântica

## Quando usar esta skill
Consulte gw://guide/auditing-fiction para obras de ficção. Para não ficção use nonfiction-structure.

## Procedimento obrigatório
1. **Mapeie a arquitetura global**: use `gw_review_overview` e examine contagens e repetições. Em modo compacto agrupe leituras com `gw_execute` e devolva só os sinais necessários.
2. **Em Ficção**:
   - Consulte `gw_get_characters` e `gw_get_threads` para verificar arcos ativos, promessas narrativas (setups) sem resolução (payoffs) e consistência temporal.
   - Avalie variação de ritmo (cenas de ação/conflito vs. respiro/reflexão) e ganchos de abertura/fechamento de capítulo.
3. **Entregue diagnóstico acionável**: aponte capítulo exato, problema observado e ajuste concreto (cortar, fundir, antecipar ou aprofundar).

## Anti-padrões (evitar)
- Criticar ritmo sem olhar a contagem real de palavras e a função estrutural do capítulo na parte.
- Tratar uma elipse ou um mistério deliberado como erro sem conferir evidências.
