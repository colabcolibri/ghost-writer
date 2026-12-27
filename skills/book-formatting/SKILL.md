---
name: book-formatting
description: Formatação editorial no Ghost Writer: elementos pré-textuais e pós-textuais, alinhamentos ([center], [right], [left]), citações, notas de rodapé, imagens e preparação para exportação/leitor web. Use antes de diagramar seções especiais ou inserir ilustrações.
category: Diagramação & Exportação
allowed-tools: gw_get_book_overview gw_get_chapter gw_mutate_chapter gw_get_illustrations gw_list_images
metadata:
  id: book_formatting
  title: Formatação Editorial, Ilustrações & Pré-textuais
  version: "2.0"
---

# Formatação Editorial, Ilustrações & Pré-textuais

## Quando usar esta skill
Ative quando precisar formatar páginas pré-textuais/pós-textuais (folha de rosto, dedicatória, epígrafe, ficha catalográfica), adicionar notas de rodapé, inserir imagens respeitando consistência visual, ou preparar capítulos para o Leitor Web e impressão.

## Procedimento obrigatório
1. **Consulte o guia oficial**: leia o resource `gw://guide/formatting` para garantir conformidade com a sintaxe exata de blocos (`[center]`, `[right]`, `[left]`, citações `>`, notas de rodapé e quebras).
   - Para notas, preserve a chamada e a definição no mesmo capítulo, inclusive em traduções. Confira o resultado com `gw_get_chapter` após editar.
2. **Valide ativos visuais antes de inserir**: chame `gw_get_illustrations` e `gw_list_images` para reutilizar imagens existentes com caminhos relativos corretos (`assets/...`).
3. **Verifique seções pré/pós-textuais**: use `gw_get_book_overview` para conferir ordem, categoria editorial (`frontmatter`, `chapter`, `backmatter`, `promo`) e alinhamentos configurados.
4. **Aplique mudanças pontuais**: utilize `gw_mutate_chapter` preservando o conteúdo autoral intacto.

## Anti-padrões (evitar)
- Inserir HTML bruto desnecessário quando a sintaxe Markdown/diretivas do Ghost Writer resolve nativamente.
- Referenciar arquivos de imagem sem confirmar que existem via `gw_list_images`.
