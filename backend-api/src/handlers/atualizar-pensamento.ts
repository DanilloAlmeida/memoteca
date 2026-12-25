import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyResultV2,
} from 'aws-lambda';

import { AtualizarPensamento } from '../application/atualizar-pensamento.js';
import { ErroValidacao } from '../application/criar-pensamento.js';
import type { PensamentoRepository } from '../application/pensamento-repository.js';
import type { Pensamento } from '../domain/pensamento.js';

class ErroRequisicaoInvalida extends Error {
  constructor(
    readonly code: string,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'ErroRequisicaoInvalida';
  }
}

class ParametroCaminhoInvalidoError extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ParametroCaminhoInvalidoError';
  }
}

function respostaJson(statusCode: number, body: unknown): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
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

function decodificarBase64(body: string): string {
  const formatoValido = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
  if (!formatoValido.test(body)) {
    throw new ErroRequisicaoInvalida('INVALID_BASE64', 'O corpo da requisição deve conter Base64 válido.');
  }

  const bytes = Buffer.from(body, 'base64');
  if (bytes.toString('base64') !== body) {
    throw new ErroRequisicaoInvalida('INVALID_BASE64', 'O corpo da requisição deve conter Base64 válido.');
  }

  return bytes.toString('utf8');
}

function lerPensamento(body: string | undefined, isBase64Encoded: boolean): Omit<Pensamento, 'id'> {
  if (body === undefined || body.length === 0) {
    throw new ErroRequisicaoInvalida('INVALID_REQUEST_BODY', 'O corpo da requisição é obrigatório.');
  }

  const json = isBase64Encoded ? decodificarBase64(body) : body;
  let valor: unknown;
  try {
    valor = JSON.parse(json);
  } catch {
    throw new ErroRequisicaoInvalida('INVALID_JSON', 'O corpo da requisição deve conter JSON válido.');
  }

  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) {
    throw new ErroRequisicaoInvalida('INVALID_REQUEST_BODY', 'O corpo deve ser um objeto JSON.');
  }

  const entrada = valor as Record<string, unknown>;
  if (Object.hasOwn(entrada, 'id')) {
    throw new ErroRequisicaoInvalida('INVALID_REQUEST_BODY', 'O campo id não pode ser informado.');
  }

  const campos = ['conteudo', 'autoria', 'modelo', 'favorito'] as const;
  for (const campo of campos) {
    if (!Object.hasOwn(entrada, campo)) {
      throw new ErroRequisicaoInvalida('INVALID_REQUEST_BODY', `O campo ${campo} é obrigatório.`);
    }
  }
  if (
    typeof entrada.conteudo !== 'string' ||
    typeof entrada.autoria !== 'string' ||
    typeof entrada.modelo !== 'string' ||
    typeof entrada.favorito !== 'boolean'
  ) {
    throw new ErroRequisicaoInvalida('INVALID_REQUEST_BODY', 'Os campos devem ter os tipos esperados.');
  }

  return {
    conteudo: entrada.conteudo,
    autoria: entrada.autoria,
    modelo: entrada.modelo,
    favorito: entrada.favorito,
  };
}

export function atualizarPensamentoHandler(
  repositorio: PensamentoRepository,
): (event: APIGatewayProxyEventV2) => Promise<APIGatewayProxyResultV2> {
  const casoDeUso = new AtualizarPensamento(repositorio);

  return async (event) => {
    let id: number;
    let campos: Omit<Pensamento, 'id'>;
    try {
      id = lerId(event.pathParameters?.id);
      campos = lerPensamento(event.body, event.isBase64Encoded ?? false);
    } catch (erro) {
      if (erro instanceof ParametroCaminhoInvalidoError) {
        return respostaJson(400, { error: { code: 'INVALID_PATH_PARAMETER', message: erro.message } });
      }
      if (erro instanceof ErroRequisicaoInvalida) {
        return respostaJson(400, { error: { code: erro.code, message: erro.message } });
      }
      throw erro;
    }

    try {
      const pensamento = await casoDeUso.executar({ id, ...campos });
      if (pensamento === undefined) {
        return respostaJson(404, {
          error: { code: 'PENSAMENTO_NOT_FOUND', message: 'Pensamento não encontrado.' },
        });
      }
      return respostaJson(200, pensamento);
    } catch (erro) {
      if (!(erro instanceof ErroValidacao)) throw erro;
      return respostaJson(400, {
        error: { code: 'VALIDATION_ERROR', message: erro.message },
      });
    }
  };
}
