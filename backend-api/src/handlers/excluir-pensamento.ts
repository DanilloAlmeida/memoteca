import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyResultV2,
} from 'aws-lambda';

import { ExcluirPensamento } from '../application/excluir-pensamento.js';
import type { PensamentoRepository } from '../application/pensamento-repository.js';

class ParametroCaminhoInvalidoError extends Error {
  constructor() {
    super('O parâmetro id deve ser um inteiro positivo e seguro.');
    this.name = 'ParametroCaminhoInvalidoError';
  }
}

function lerId(valor: string | undefined): number {
  if (valor === undefined || !/^[1-9]\d*$/.test(valor)) {
    throw new ParametroCaminhoInvalidoError();
  }

  const id = Number(valor);
  if (!Number.isSafeInteger(id)) {
    throw new ParametroCaminhoInvalidoError();
  }

  return id;
}

function respostaJson(
  statusCode: number,
  body: unknown,
): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

export function excluirPensamentoHandler(
  repositorio: PensamentoRepository,
): (event: APIGatewayProxyEventV2) => Promise<APIGatewayProxyResultV2> {
  const casoDeUso = new ExcluirPensamento(repositorio);

  return async (event) => {
    let id: number;
    try {
      id = lerId(event.pathParameters?.id);
    } catch (erro) {
      if (!(erro instanceof ParametroCaminhoInvalidoError)) throw erro;
      return respostaJson(400, {
        error: {
          code: 'INVALID_PATH_PARAMETER',
          message: erro.message,
        },
      });
    }

    const excluido = await casoDeUso.executar(id);
    if (!excluido) {
      return respostaJson(404, {
        error: {
          code: 'PENSAMENTO_NOT_FOUND',
          message: 'Pensamento não encontrado.',
        },
      });
    }

    return { statusCode: 204, body: '' };
  };
}
