# Conhecimento e referências da coleção

Use a coleção para reunir, por exemplo, a cronologia da série, mapas em PDF e fontes históricas que servem a vários volumes. Mantenha no livro entrevistas, rascunhos e notas que só interessam àquele volume. Livros comuns e livros-jogo usam o mesmo acervo.

## Onde trabalhar

- **Biblioteca → Conhecimento**, no cabeçalho da coleção, mostra apenas o que é compartilhado. Funciona inclusive antes de criar o primeiro volume. Por padrão, o que for adicionado ali fica disponível para volumes atuais e futuros.
- **Livro → Organizar → Conhecimento** reúne os itens do volume e da coleção. O menu do livro também oferece o atalho **Conhecimento**. Ao adicionar materiais ou fontes pelo livro, confira o destino. O padrão é **Este livro**. Escolha **Coleção** para compartilhar.
- **Livros avulsos** mantêm o acervo local. Você pode reunir livros numa coleção antes de compartilhar os itens que escolher.

| Aba | Como usar |
| --- | --- |
| Materiais | Crie notas ou envie arquivos de texto e dados de até 2 MB, PDF ou Word de até 25 MB por arquivo. |
| Pesquisas | Consulte pesquisas, confira fontes e arquive registros. O Crossref recebe a consulta digitada. Pelo livro também é possível pedir uma pesquisa ao Coautor. |
| Fontes | Use **Adicionar referência** para cadastrar um título e, se disponíveis, autoria, ano, endereço, DOI, ISBN, localização e notas. A bibliografia exportada reúne fontes conferidas de pesquisas ativas, sem repetir a mesma fonte. |

Arquivos, pesquisas e referências bibliográficas formam o acervo. As imagens de referência visual continuam no fluxo de ilustração.

## Escolher o que cada livro pode usar

Em **Conhecimento**, use **Ativo** ou **Inativo** ao lado de um item, uma pasta ou um acervo. As abas **Materiais**, **Pesquisas** e **Fontes** têm pastas e controles independentes. Ao trocar de aba, o volume selecionado permanece o mesmo.

- No livro, altere o acesso desse volume. Use **Ativos da coleção** para excluir da lista os materiais locais e os compartilhados inativos. Combine os filtros com a busca. Em **Inativos**, é possível reativar um arquivo pelo nome, sem visualizar seu conteúdo.
- Na coleção, escolha um volume no seletor para conferir ou mudar o que ele recebe. A edição e a exclusão continuam afetando o arquivo compartilhado.
- Em **Coleção inteira**, desative para pausar em todos os livros. Reativar recupera as escolhas individuais. O filtro **Ativos** nessa visão mostra os arquivos liberados pela coleção, mesmo que um livro específico esteja sem acesso.
- Em **Apenas volumes futuros**, defina o padrão de cada arquivo para os próximos livros, sem alterar os atuais.

Por exemplo, para reservar o desfecho para o segundo livro, mantenha o arquivo ativo na coleção, desative-o no primeiro livro e desative o padrão para volumes futuros. O segundo livro continua com acesso.

A lista normal do livro, a leitura, o download, a busca e o MCP respeitam o acesso vigente. Uma referência já gravada num capítulo mantém o caminho. A regra não remove trechos já copiados para manuscritos ou conversas, nem restringe o acesso direto ao disco.

## Pesquisas, fontes e bibliografia

- **Pausar uma pesquisa** retira o registro e suas citações do contexto daquele livro. Se a mesma fonte tiver outra pesquisa ativa no acervo, ela continua disponível por meio dessa pesquisa.
- **Pausar uma fonte** retira a referência e suas evidências de todas as pesquisas do mesmo acervo. Os registros locais e compartilhados têm controles separados, mesmo quando citam o mesmo DOI. Referências manuais que repetem a fonte no resumo também deixam de aparecer para o Coautor.
- **Arquivar** continua sendo uma ação sobre a pesquisa inteira. Para ocultá-la apenas em um volume, use o controle de acesso. Para recuperar uma fonte marcada como **Pesquisa pausada**, reative a pesquisa que a cita.
- **Conferir** mantém a marca de verificação ao pausar e reativar a fonte. A bibliografia inclui apenas fontes ativas e conferidas de pesquisas ativas e não arquivadas. Na coleção, selecionar um volume limita a exportação às fontes compartilhadas disponíveis para ele. Para incluir as locais, exporte pelo livro.
- O Coautor e o MCP recebem apenas os itens liberados. Uma pesquisa com fontes ocultas não pode ser substituída integralmente pelo livro enquanto o acesso estiver parcial. O resumo autoral de uma pesquisa continua disponível se apenas uma das fontes for pausada. Para ocultar também o resumo, pause a pesquisa.

## Organizar em pastas

Cada aba tem uma árvore por acervo. **Este livro** reúne os itens locais, inclusive em livros avulsos. **Coleção** reúne os compartilhados. O controle ao lado do nome do acervo pausa ou reativa todos os seus materiais de uma vez. Dentro do livro, a escolha vale só para esse livro.

1. Clique em **Nova pasta** no acervo desejado. Use o ícone de pasta com sinal de mais para criar uma subpasta.
2. Arraste um item ou uma pasta até a pasta de destino ou use **Mover para pasta**. Para voltar ao primeiro nível, escolha o nome do acervo. Para organizar a árvore compartilhada, abra o conhecimento pela biblioteca da coleção.
3. Desative uma pasta para suspender o acesso aos itens e subpastas, inclusive aos materiais que entrarão nela depois. Reativar a pasta preserva as escolhas individuais. Um arquivo que estava inativo continua inativo.
4. Use **Renomear pasta** ou **Remover pasta**. Remover faz o conteúdo subir um nível. Ao sair de uma pasta, o material deixa de herdar as restrições dela.

As pastas são virtuais. Cada árvore usa um arquivo `.reference-layout.json` no livro ou na coleção. Pesquisas e fontes guardam suas árvores nas subpastas `.research/` e `.sources/`. Os caminhos no disco e as referências nos capítulos continuam iguais. As preferências locais ficam em `.knowledge-access.json` no livro e as compartilhadas em `collection.json`. Arquivos novos aparecem na raiz do acervo até serem organizados.

## Mover do livro para a coleção

1. Abra o livro de origem e localize o item em **Conhecimento**.
2. Escolha **Mover para a coleção** e confirme o nome do item. Em **Fontes**, confira a pesquisa indicada junto à fonte.
3. Verifique a marca **Coleção**. Os volumes passam a usar o mesmo item. Editar ou excluir um arquivo compartilhado afeta todos eles.

O arquivo mantém o caminho relativo usado pelos capítulos. Se o destino já tiver um arquivo com o mesmo caminho, a movimentação é recusada e os dois arquivos ficam intactos. Quando existem versões nos dois lugares, uma leitura sem escopo prefere a do livro.

Uma referência cadastrada manualmente cria uma pesquisa de uma fonte. Se uma pesquisa tiver várias fontes, a movimentação inclui todas elas, o resumo, as lacunas e as conferências. O identificador continua o mesmo e os vínculos com capítulos pertencem ao volume original. A opção de salvar uma cópia cria um registro independente.

Nenhum material existente é movido automaticamente ao criar ou abrir uma coleção. Ao remover um volume, o acervo compartilhado continua na coleção e o livro avulso perde acesso a ele. Se a retirada desfizer a coleção porque seu único livro tem o mesmo identificador, o acervo é incorporado ao livro. Conflitos interrompem essa operação antes da troca de pastas.

## Integração

As rotas de pastas e acesso aceitam `section` com os valores `materials` (padrão), `research` e `sources`. Use o `path` devolvido pela listagem de gestão para identificar cada item e `sourceIndexes` para conferir a posição original de uma fonte em uma pesquisa filtrada.

Cada pasta de livro ou coleção pode conter `conhecimento/` e `pesquisas.json`. A API usa `/api/books/:id` ou `/api/collections/:id` como base. A coleção acessa apenas seus próprios dados. O servidor determina a coleção de destino pelo livro de origem.

| Operação | Rota relativa à base |
| --- | --- |
| Listar e ler arquivos | `GET /knowledge`, `GET /knowledge/file` e `GET /knowledge/raw` |
| Gerenciar materiais | `GET /knowledge?manage=true` (na coleção, use também `&volume=<id>` para ver um livro) |
| Organizar pastas | `POST /knowledge/layout` com `scope` e `change` (ações `create`, `rename`, `move` ou `remove`). |
| Alterar acesso | `POST /knowledge/access` com `scope`, `path`, `folderId` para pasta ou raiz, `expectedRevision` (updatedAt), `expectedAccess` (access.revision) e `active`. Na coleção, acrescente `bookId` para um volume ou `future=true` para o padrão futuro. |
| Criar, editar e remover | `PUT /knowledge/file` e `DELETE /knowledge/file` |
| Mover arquivo a partir do livro | `POST /knowledge/move` com `path` e `expectedRevision` |
| Gerenciar pesquisas e fontes | `GET /research?manage=research` ou `GET /research?manage=sources`. Na coleção, acrescente `&volume=<id>` para ver um livro. |
| Consultar e alterar pesquisas | `GET /research` e `POST /research` |
| Mover pesquisa a partir do livro | `POST /research` com `action=move`, `id` e `expectedRevision` |

Use o último `updatedAt` como `expectedRevision`. Em caso de conflito, releia o registro antes de tentar novamente. Para criar um arquivo sem substituir outro, envie `createOnly=true`. Para uso pelo agente, consulte o [guia MCP](../server/mcp/README.md#research).
