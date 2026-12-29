# Conhecimento e referências da coleção

Use a coleção para reunir, por exemplo, a cronologia da série, mapas em PDF e fontes históricas que servem a vários volumes. Mantenha no livro entrevistas, rascunhos e notas que só interessam àquele volume. Livros comuns e livros-jogo usam o mesmo acervo.

## Onde trabalhar

- **Biblioteca → Conhecimento**, no cabeçalho da coleção, mostra apenas o que é compartilhado. Funciona inclusive antes de criar o primeiro volume. Tudo o que for adicionado ali fica disponível para volumes atuais e futuros.
- **Livro → Organizar → Conhecimento** reúne os itens do volume e da coleção. O menu do livro também oferece o atalho **Conhecimento**. Ao adicionar materiais ou fontes pelo livro, confira o destino. O padrão é **Este livro**. Escolha **Coleção** para compartilhar.
- **Livros avulsos** mantêm o acervo local. Você pode reunir livros numa coleção antes de compartilhar os itens que escolher.

| Aba | Como usar |
| --- | --- |
| Materiais | Crie notas ou envie arquivos de texto e dados de até 2 MB, PDF ou Word de até 25 MB por arquivo. |
| Pesquisas | Consulte pesquisas, confira fontes e arquive registros. O Crossref recebe a consulta digitada. Pelo livro também é possível pedir uma pesquisa ao Coautor. |
| Fontes | Use **Adicionar referência** para cadastrar um título e, se disponíveis, autoria, ano, endereço, DOI, ISBN, localização e notas. A bibliografia exportada reúne fontes conferidas de pesquisas ativas, sem repetir a mesma fonte. |

Arquivos, pesquisas e referências bibliográficas formam o acervo. As imagens de referência visual continuam no fluxo de ilustração.

## Mover do livro para a coleção

1. Abra o livro de origem e localize o item em **Conhecimento**.
2. Escolha **Mover para a coleção** e confirme o nome do item. Em **Fontes**, confira a pesquisa indicada junto à fonte.
3. Verifique a marca **Coleção**. Os volumes passam a usar o mesmo item. Editar ou excluir um arquivo compartilhado afeta todos eles.

O arquivo mantém o caminho relativo usado pelos capítulos. Se o destino já tiver um arquivo com o mesmo caminho, a movimentação é recusada e os dois arquivos ficam intactos. Quando existem versões nos dois lugares, uma leitura sem escopo prefere a do livro.

Uma referência cadastrada manualmente cria uma pesquisa de uma fonte. Se uma pesquisa tiver várias fontes, a movimentação inclui todas elas, o resumo, as lacunas e as conferências. O identificador continua o mesmo e os vínculos com capítulos pertencem ao volume original. A opção de salvar uma cópia cria um registro independente.

Nenhum material existente é movido automaticamente ao criar ou abrir uma coleção. Ao remover um volume, o acervo compartilhado continua na coleção e o livro avulso perde acesso a ele. Se a retirada desfizer a coleção porque seu único livro tem o mesmo identificador, o acervo é incorporado ao livro. Conflitos interrompem essa operação antes da troca de pastas.

## Integração

Cada pasta de livro ou coleção pode conter `conhecimento/` e `pesquisas.json`. A API usa `/api/books/:id` ou `/api/collections/:id` como base. A coleção acessa apenas seus próprios dados. O servidor determina a coleção de destino pelo livro de origem.

| Operação | Rota relativa à base |
| --- | --- |
| Listar e ler arquivos | `GET /knowledge`, `GET /knowledge/file` e `GET /knowledge/raw` |
| Criar, editar e remover | `PUT /knowledge/file` e `DELETE /knowledge/file` |
| Mover arquivo a partir do livro | `POST /knowledge/move` com `path` e `expectedRevision` |
| Consultar e alterar pesquisas | `GET /research` e `POST /research` |
| Mover pesquisa a partir do livro | `POST /research` com `action=move`, `id` e `expectedRevision` |

Use o último `updatedAt` como `expectedRevision`. Em caso de conflito, releia o registro antes de tentar novamente. Para criar um arquivo sem substituir outro, envie `createOnly=true`. Para uso pelo agente, consulte o [guia MCP](../server/mcp/README.md#research).
