---
name: editorial-review
description: Revisão editorial profunda de prosa, clareza, costura lógica entre parágrafos e capítulos, eliminação de redundâncias e copidesque preservando a voz do autor. Use ao revisar capítulos ou executar auditorias de escrita no Ghost Writer.
category: Editorial & Prosa
allowed-tools: gw_execute gw_editorial_memory gw_review_overview gw_propose_edit gw_get_book_overview gw_get_chapter gw_search_book gw_mutate_chapter gw_mutate_subtask
metadata:
  id: editorial_review
  title: Revisão Editorial & Costura de Prosa
  version: "2.0"
---

# Revisão Editorial & Costura de Prosa

## Quando usar esta skill
Ative quando o autor pedir revisão de estilo, copidesque, checagem de saltos lógicos, redundâncias ou fluidez de transição em um ou mais capítulos.

## Procedimento obrigatório
1. **Leia o contexto do livro**: use as diretrizes recebidas. Consulte `gw_editorial_memory` se precisar de fatos ou decisões.
2. **Leia o capítulo-alvo e suas fronteiras**: para transições, combine leituras em `gw_execute` com a receita `continuity` no modo compacto. Para correções locais, leia só o trecho necessário. No catálogo direto, use `gw_get_chapter` paginado.
3. **Audite em 4 camadas**:
   - **Costura lógica**: há saltos de raciocínio entre parágrafos ou afirmações sem ponte?
   - **Redundância**: ideias repetidas com palavras diferentes no mesmo capítulo ou em capítulos vizinhos?
   - **Clareza e ritmo**: períodos longos demais, voz passiva excessiva, jargões sem explicação ou clichês?
   - **Fidelidade à voz**: preserve vocabulário autoral, metáforas marcantes e intenção emocional.
4. **Sugira antes de editar**. Use `gw_propose_edit` para revisão pelo autor. Só edite diretamente com pedido explícito e `expectedRevision`.
5. **Coordene o escopo**. Use `gw_review_overview` e `compare`. Só delegue intervalos independentes quando preciso. Um editor consolida as evidências sem duplicar gravações.

## Anti-padrões (evitar)
- Pasteurizar a voz do autor trocando frases vivas por texto corporativo genérico.
- Alterar fatos de cânone, nomes de personagens ou conceitos sem checar o restante do livro via `gw_search_book`.
