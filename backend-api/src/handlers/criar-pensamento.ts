import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyResultV2,
} from 'aws-lambda';

import { CriarPensamento, ErroValidacao } from '../application/criar-pensamento.js';
import type { PensamentoRepository } from '../application/pensamento-repository.js';
import type { NovoPensamento } from '../domain/pensamento.js';

class ErroRequisicaoInvalida extends Error {
  constructor(
    readonly code: string,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'ErroRequisicaoInvalida';
  }
}

function respostaJson(statusCode: number, body: unknown): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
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

function lerPensamento(body: string | undefined, isBase64Encoded: boolean): NovoPensamento {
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
    throw new ErroRequisicaoInvalida('INVALID_PENSAMENTO', 'O corpo deve ser um objeto JSON.');
  }

  const entrada = valor as Record<string, unknown>;
  if (Object.hasOwn(entrada, 'id')) {
    throw new ErroRequisicaoInvalida('ID_NOT_ALLOWED', 'O campo id não pode ser informado.');
  }

  const campos = ['conteudo', 'autoria', 'modelo', 'favorito'] as const;
  for (const campo of campos) {
    if (!Object.hasOwn(entrada, campo)) {
      throw new ErroRequisicaoInvalida('INVALID_PENSAMENTO', `O campo ${campo} é obrigatório.`);
    }
  }
  if (
    typeof entrada.conteudo !== 'string' ||
    typeof entrada.autoria !== 'string' ||
    typeof entrada.modelo !== 'string' ||
    typeof entrada.favorito !== 'boolean'
  ) {
    throw new ErroRequisicaoInvalida('INVALID_PENSAMENTO', 'Os campos devem ter os tipos esperados.');
  }

  return {
    conteudo: entrada.conteudo,
    autoria: entrada.autoria,
    modelo: entrada.modelo,
    favorito: entrada.favorito,
  };
}

export function criarPensamentoHandler(
  repositorio: PensamentoRepository,
): (event: APIGatewayProxyEventV2) => Promise<APIGatewayProxyResultV2> {
  const casoDeUso = new CriarPensamento(repositorio);

  return async (event) => {
    let entrada: NovoPensamento;
    try {
      entrada = lerPensamento(event.body, event.isBase64Encoded ?? false);
    } catch (erro) {
      if (!(erro instanceof ErroRequisicaoInvalida)) throw erro;
      return respostaJson(400, { error: { code: erro.code, message: erro.message } });
    }

    try {
      return respostaJson(201, await casoDeUso.executar(entrada));
    } catch (erro) {
      if (!(erro instanceof ErroValidacao)) throw erro;
      return respostaJson(400, {
        error: { code: 'VALIDATION_ERROR', message: erro.message },
      });
    }
  };
}
