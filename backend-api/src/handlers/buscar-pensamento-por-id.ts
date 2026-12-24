import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyResultV2,
} from 'aws-lambda';

import { BuscarPensamentoPorId } from '../application/buscar-pensamento-por-id.js';
import type { PensamentoRepository } from '../application/pensamento-repository.js';

class ParametroCaminhoInvalidoError extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ParametroCaminhoInvalidoError';
  }
}

function lerId(valor: string | undefined): number {
  if (valor === undefined || !/^[1-9]\d*$/.test(valor)) {
    throw new ParametroCaminhoInvalidoError(
      'O parâmetro id deve ser um inteiro positivo e seguro.',
    );
  }

  const id = Number(valor);
  if (!Number.isSafeInteger(id)) {
    throw new ParametroCaminhoInvalidoError(
      'O parâmetro id deve ser um inteiro positivo e seguro.',
    );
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

export function criarBuscarPensamentoPorIdHandler(
  repositorio: PensamentoRepository,
): (event: APIGatewayProxyEventV2) => Promise<APIGatewayProxyResultV2> {
  const casoDeUso = new BuscarPensamentoPorId(repositorio);

  return async (event: APIGatewayProxyEventV2) => {
    let id: number;
    try {
      id = lerId(event.pathParameters?.id);
    } catch (erro) {
      if (!(erro instanceof ParametroCaminhoInvalidoError)) {
        throw erro;
      }

      return respostaJson(400, {
        error: {
          code: 'INVALID_PATH_PARAMETER',
          message: erro.message,
        },
      });
    }

    const pensamento = await casoDeUso.executar(id);
    if (pensamento === undefined) {
      return respostaJson(404, {
        error: {
          code: 'PENSAMENTO_NOT_FOUND',
          message: 'Pensamento não encontrado.',
        },
      });
    }

    return respostaJson(200, pensamento);
  };
}
