import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { describe, expect, it, vi } from 'vitest';

import type { PensamentoRepository } from '../src/application/pensamento-repository.js';
import { excluirPensamentoHandler } from '../src/handlers/excluir-pensamento.js';

function exigirResposta(resposta: APIGatewayProxyResultV2) {
  if (typeof resposta === 'string') throw new Error('Resposta inesperada em formato string.');
  return resposta;
}

function criarEvento(id?: string): APIGatewayProxyEventV2 {
  return {
    version: '2.0',
    routeKey: 'DELETE /pensamentos/{id}',
    rawPath: `/pensamentos/${id ?? ''}`,
    rawQueryString: '',
    headers: {},
    requestContext: {} as APIGatewayProxyEventV2['requestContext'],
    isBase64Encoded: false,
    pathParameters: id === undefined ? undefined : { id },
  } as APIGatewayProxyEventV2;
}

function criarRepositorio(): PensamentoRepository {
  return {
    listar: vi.fn(),
    buscarPorId: vi.fn(),
    criar: vi.fn(),
    atualizar: vi.fn(),
    excluir: vi.fn().mockResolvedValue(true),
  };
}

describe('excluirPensamentoHandler', () => {
  it('exclui com HTTP 204 e body vazio', async () => {
    const repositorio = criarRepositorio();
    const resposta = exigirResposta(
      await excluirPensamentoHandler(repositorio)(criarEvento('32')),
    );

    expect(resposta.statusCode).toBe(204);
    expect(resposta.body).toBe('');
    expect(repositorio.excluir).toHaveBeenCalledWith(32);
  });

  it.each([
    ['ausente', undefined],
    ['vazio', ''],
    ['zero', '0'],
    ['negativo', '-1'],
    ['decimal', '1.5'],
    ['não numérico', 'abc'],
    ['acima do limite seguro', '9007199254740992'],
  ])('retorna HTTP 400 para ID %s sem chamar o repositório', async (_caso, id) => {
    const repositorio = criarRepositorio();
    const resposta = exigirResposta(
      await excluirPensamentoHandler(repositorio)(criarEvento(id)),
    );

    expect(resposta.statusCode).toBe(400);
    expect(JSON.parse(resposta.body as string)).toMatchObject({
      error: {
        code: 'INVALID_PATH_PARAMETER',
        message: expect.any(String),
      },
    });
    expect(repositorio.excluir).not.toHaveBeenCalled();
  });

  it('retorna HTTP 404 quando o pensamento não existe', async () => {
    const repositorio = criarRepositorio();
    vi.mocked(repositorio.excluir).mockResolvedValue(false);
    const resposta = exigirResposta(
      await excluirPensamentoHandler(repositorio)(criarEvento('404')),
    );

    expect(resposta.statusCode).toBe(404);
    expect(JSON.parse(resposta.body as string)).toEqual({
      error: {
        code: 'PENSAMENTO_NOT_FOUND',
        message: 'Pensamento não encontrado.',
      },
    });
    expect(repositorio.excluir).toHaveBeenCalledWith(404);
  });

  it('propaga erros inesperados do repositório', async () => {
    const falha = new Error('falha interna');
    const repositorio = criarRepositorio();
    vi.mocked(repositorio.excluir).mockRejectedValue(falha);

    await expect(
      excluirPensamentoHandler(repositorio)(criarEvento('32')),
    ).rejects.toBe(falha);
  });
});
