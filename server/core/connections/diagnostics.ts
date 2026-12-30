import { LoginExpired } from './oauth.ts'

// Transport error messages may contain the response body or request credentials.
export function connectionFailure(error: unknown) {
  if (error instanceof LoginExpired)
    return 'Não foi possível renovar o acesso. Reconecte com OAuth e teste de novo.'
  const e = error as
    | { code?: number | string; name?: string; cause?: { code?: string } }
    | undefined
  switch (e?.code ?? e?.cause?.code) {
    case 401:
      return 'Autenticação necessária (HTTP 401). Conecte com OAuth ou, em Editar, confira o cabeçalho Authorization com o valor Bearer seguido do token.'
    case 403:
      return 'Acesso negado (HTTP 403). Confira as permissões da conta e do token no serviço.'
    case 404:
      return 'Endpoint não encontrado (HTTP 404). Confira a URL completa do servidor MCP.'
    case 405:
    case 406:
    case 415:
      return 'O servidor recusou a requisição. Confira se a URL aceita Streamable HTTP.'
    case 429:
      return 'O serviço atingiu o limite de requisições (HTTP 429). Aguarde antes de testar novamente.'
    case 'ENOENT':
      return 'Programa não encontrado. Confira o caminho do executável.'
    case 'ENOTFOUND':
    case 'ECONNREFUSED':
      return 'Servidor inacessível. Confira o endereço, a porta e a conexão de rede.'
    case 'ETIMEDOUT':
    case -32001:
      return 'O tempo para conectar ao servidor MCP se esgotou.'
  }
  if (typeof e?.code === 'number' && e.code >= 500 && e.code <= 599)
    return 'Falha no servidor MCP (HTTP ' + e.code + '). Tente novamente mais tarde.'
  return 'Não foi possível listar as ferramentas. Confira o endereço ou comando e o transporte MCP.'
}
