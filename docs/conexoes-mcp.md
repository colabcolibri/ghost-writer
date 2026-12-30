# Conexões MCP externas

O Writer pode usar ferramentas de outro servidor durante a coautoria. O [guia MCP](../server/mcp/README.md) também explica o sentido inverso, quando outro aplicativo acessa o Writer.

## Onde configurar

- Na biblioteca, abra **Estúdio → Conexões MCP** para gerenciar todos os cadastros da biblioteca.
- Dentro do livro, abra **Preferências → Conexões MCP**. A tela mostra as conexões disponíveis para aquela obra. Também fica nas configurações de IA e no menu de contexto do coautor.
- Escolha **Nova conexão**. Dê um nome e explique quando o coautor deve usá-la. Por exemplo, “Procurar referências por título e autor no acervo da editora”.

| Alcance | Quem pode usar |
| --- | --- |
| Livro | Apenas o livro aberto, inclusive quando faz parte de uma coleção |
| Coleção | Os volumes daquela coleção. Abra um dos volumes para cadastrar |
| Biblioteca | Todos os livros da biblioteca local. Só o autor pode cadastrar nesse alcance |

Em uma conexão compartilhada, **Pausar neste livro** afeta apenas a obra aberta. **Retomar neste livro** volta a respeitar as permissões compartilhadas. Editar o cadastro, alterar a lista de ferramentas, desativar para todos e remover afetam o escopo inteiro.

## Cadastrar e liberar

1. Escolha **Streamable HTTP** para servidores HTTPS ou HTTP local. Use a URL do endpoint MCP sem usuário, senha, parâmetros de consulta ou fragmento. Se o serviço oferece login OAuth, deixe o campo de cabeçalhos vazio e conecte após salvar. Para um token manual, adicione o cabeçalho `Authorization` com valor `Bearer <token>`. Para chave de API, use o nome do cabeçalho indicado pelo serviço.
2. Para um servidor **stdio** instalado no computador, informe o executável e um argumento público por linha, sem aspas de shell. Use caminhos absolutos. Para segredos, use as variáveis de ambiente. O processo roda com as permissões do usuário e pode acessar arquivos locais. Confira a origem do programa e cada argumento antes de testar.
3. **Salvar conexão** grava o cadastro inativo. **Testar conexão** abre a conexão ou inicia o processo, envia as credenciais configuradas e lista as ferramentas. Só teste destinos confiáveis.
4. Leia as descrições, marque as ferramentas necessárias e escolha **Salvar permissões**. Comece apenas com consultas. A liberação vale para o coautor, subagentes e clientes MCP autorizados naquele escopo. A chamada pode enviar conteúdo da obra ao serviço. A indicação de leitura vem do próprio servidor.
5. Para revogar, abra **Ferramentas**, desmarque o acesso e salve. Uma edição do cadastro limpa as permissões. Trocar endereço, executável ou argumentos exige preencher novamente as credenciais. Após uma mudança de esquema no servidor, teste outra vez e confira a nova lista.

## Entrar com OAuth

Para a Colab Colibri, mantenha a URL `https://cursos.colabcolibri.com/api/mcp`. Se a conexão já aparece na lista, inclusive com a marca **Coautor**, use o cadastro existente.

1. Na conexão, selecione **Conectar com OAuth**. Confira o endereço e escolha **Abrir login**. Se a aba não abrir, use o link que aparece no cartão.
2. Entre no serviço, confira os acessos solicitados e autorize. O Writer espera até dez minutos. Se você fechou o painel, abra-o novamente ou clique em **Atualizar conexões**.
3. Após **Login concluído**, escolha **Testar conexão**, marque as ferramentas que o coautor pode usar e clique em **Salvar permissões**.

A troca de conta substitui o cabeçalho `Authorization` e limpa as permissões anteriores. Os demais cabeçalhos permanecem. Um login cancelado mantém o cadastro como estava. Com prazo de validade e token de renovação disponíveis, o Writer renova o acesso antes da próxima operação. **Desconectar OAuth** apaga os tokens locais e as permissões de todo o escopo. Para revogar a autorização no provedor, acesse a conta nesse serviço.

| Resultado do teste | O que conferir |
| --- | --- |
| HTTP 401 | Falta uma credencial ou ela foi recusada. Use OAuth ou configure manualmente `Authorization` em **Editar → Adicionar cabeçalho**. Inclua o espaço entre `Bearer` e o token |
| HTTP 403 | Verifique se a conta tem permissão para usar o MCP e se o token tem os acessos necessários |
| HTTP 404 | Confirme o caminho do servidor MCP, incluindo o prefixo da API |
| Falha ao iniciar OAuth | Confira a compatibilidade abaixo. Quando o serviço fornecer um token manual, use os cabeçalhos |

## Pedir ao coautor

> Cadastre para este livro um servidor MCP chamado Acervo, em https://acervo.example.org/mcp. Ele serve para localizar referências por título. Deixe pendente para eu revisar.

Substitua o endereço ilustrativo pelo endereço do seu serviço. O coautor também pode cadastrar para a coleção do livro. Volte à tela de conexões para completar as credenciais, testar e liberar. Se a tela já estiver aberta, use **Atualizar conexões**. Mantenha tokens fora do chat, do nome, da descrição, da URL e dos argumentos.

> Consulte no Acervo a referência que mencionei. Envie apenas o título. Mostre o resultado antes de alterar o livro.

O coautor recebe instruções para pedir confirmação antes de mudar dados externos. O servidor aplica o escopo e as permissões salvas por ferramenta. Não há uma segunda janela obrigatória por chamada. Para impedir operações de escrita, deixe essas ferramentas desmarcadas e use credenciais com acesso restrito no próprio serviço.

## Arquitetura e limites

O Ghost Core fornece o cliente MCP compartilhado, com conexão, paginação e encerramento. O Writer mantém o [catálogo](../server/core/connections/catalog.ts), a [API local](../server/connections-handler.ts), as [permissões de execução](../server/core/connections/gateway.ts) e as [ferramentas do agente](../server/mcp/tools/external.ts). A conexão é aberta sob demanda e encerrada após a operação. Cada provedor usa o MCP do Writer. A tela não altera perfis globais das CLIs.

Os cadastros ficam por padrão em `~/.ghost-writer/mcp/`, em uma pasta identificada pelo caminho real da biblioteca. Cada arquivo local contém credenciais em texto simples e tem permissão `0600`. Trate backups dessa pasta como dados sensíveis. Os valores salvos não são enviados na listagem. A troca de pasta da biblioteca seleciona outro catálogo. Os processos que compartilham um catálogo precisam usar a mesma pasta de livros e, se definido, o mesmo `GW_MCP_HOME`.

O [login OAuth](../server/core/connections/oauth.ts) usa o SDK MCP, descoberta de metadados, registro dinâmico de cliente público, código com PKCE S256 e retorno local de uso único. O recurso deve corresponder à URL cadastrada. Os endpoints de autenticação precisam ter a mesma origem do servidor MCP. Provedores com servidor de identidade em outra origem ou que exigem registro prévio precisam de outra forma de autenticação. Tokens OAuth seguem o mesmo armazenamento privado dos cabeçalhos.

Esta versão atende ferramentas via Streamable HTTP e stdio. SSE legado, recursos e prompts externos, sincronização com o Analyst e seleção por conversa ficam fora desta versão. O teste utiliza servidores temporários. A disponibilidade de cada serviço depende de seu transporte, autenticação e permissões.
