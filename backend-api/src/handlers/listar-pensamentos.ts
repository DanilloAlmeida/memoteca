import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyResultV2,
} from 'aws-lambda';

import { ListarPensamentos } from '../application/listar-pensamentos.js';
import type { PensamentoRepository } from '../application/pensamento-repository.js';

import {
  lerInteiroPositivo,
  validarParametrosUnicos,
  ParametroInvalidoError,
} from './parametros-listagem.js';

export function criarListarPensamentosHandler(
  repositorio: PensamentoRepository,
): (event: APIGatewayProxyEventV2) => Promise<APIGatewayProxyResultV2> {
  const casoDeUso = new ListarPensamentos(repositorio);
  return async (event: APIGatewayProxyEventV2) => {
    const query = event.queryStringParameters ?? {};
    const queryString = event.rawQueryString ?? '';

    let page: number;
    let limit: number;
    let favorito: boolean | undefined;
    let q: string | undefined;

    try {
      validarParametrosUnicos(queryString, [
        '_page',
        '_limit',
        'q',
        'favorito',
      ]);

      page = lerInteiroPositivo(query._page, '_page', 1);
      limit = lerInteiroPositivo(query._limit, '_limit', 6, 100);

      if (query.favorito !== undefined) {
        if (query.favorito !== 'true' && query.favorito !== 'false') {
          throw new ParametroInvalidoError(
            'O parâmetro favorito deve ser true ou false.',
          );
        }

        favorito = query.favorito === 'true';
      }

      q = query.q?.trim();
    } catch (erro) {
      if (!(erro instanceof ParametroInvalidoError)) {
        throw erro;
      }

      return {
        statusCode: 400,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          error: {
            code: 'INVALID_QUERY_PARAMETER',
            message: erro.message,
          },
        }),
      };
    }

    const parametros = {
      page,
      limit,
      ...(q && q.length >= 3 ? { q } : {}),
      ...(favorito !== undefined ? { favorito } : {}),
    };
    const pensamentos = await casoDeUso.executar(parametros);
    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(pensamentos),
    };
  }
}
