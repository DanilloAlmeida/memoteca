import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyResultV2,
} from 'aws-lambda';
import { describe, expect, it, vi } from 'vitest';

import type { Pensamento } from '../src/domain/pensamento.js';
import type { PensamentoRepository } from '../src/application/pensamento-repository.js';
import { criarBuscarPensamentoPorIdHandler } from '../src/handlers/buscar-pensamento-por-id.js';

function exigirRespostaJson(resposta: APIGatewayProxyResultV2) {
  if (typeof resposta === 'string') {
    throw new Error('A resposta esperada deve ser um objeto JSON.');
  }

  return resposta;
}

function criarEvento(id?: string) {
  return {
    version: '2.0',
    routeKey: 'GET /pensamentos/{id}',
    rawPath: `/pensamentos/${id ?? ''}`,
    rawQueryString: '',
    headers: {},
    requestContext: {} as APIGatewayProxyEventV2['requestContext'],
    isBase64Encoded: false,
    pathParameters: id === undefined ? undefined : { id },
  } as APIGatewayProxyEventV2;
}

function criarRepositorio(pensamento?: Pensamento) {
  const repositorio: PensamentoRepository = {
    listar: vi.fn(),
    buscarPorId: vi.fn().mockResolvedValue(pensamento),
    criar: vi.fn(),
    atualizar: vi.fn(),
    excluir: vi.fn(),
  };

  return repositorio;
}

const pensamento: Pensamento = {
  id: 32,
  conteudo: 'Uma ideia',
  autoria: 'Ana',
  modelo: 'modelo1',
  favorito: false,
};

describe('criarBuscarPensamentoPorIdHandler', () => {
  it('retorna o pensamento existente com HTTP 200', async () => {
    const repositorio = criarRepositorio(pensamento);
    const resposta = exigirRespostaJson(
      await criarBuscarPensamentoPorIdHandler(repositorio)(criarEvento('32')),
    );

    expect(resposta.statusCode).toBe(200);
    expect(JSON.parse(resposta.body as string)).toEqual(pensamento);
    expect(repositorio.buscarPorId).toHaveBeenCalledWith(32);
  });

  it.each([
    ['ausente', undefined],
    ['vazio', ''],
    ['zero', '0'],
    ['negativo', '-1'],
    ['decimal', '1.5'],
    ['não numérico', 'abc'],
    ['acima da precisão segura', '9007199254740992'],
  ])('retorna HTTP 400 para ID %s', async (_caso, id) => {
    const repositorio = criarRepositorio();
    const resposta = exigirRespostaJson(
      await criarBuscarPensamentoPorIdHandler(repositorio)(criarEvento(id)),
    );

    expect(resposta.statusCode).toBe(400);
    expect(JSON.parse(resposta.body as string)).toMatchObject({
      error: {
        code: 'INVALID_PATH_PARAMETER',
        message: expect.any(String),
      },
    });
    expect(repositorio.buscarPorId).not.toHaveBeenCalled();
  });

  it('retorna HTTP 404 quando o ID válido não existe', async () => {
    const repositorio = criarRepositorio();
    const resposta = exigirRespostaJson(
      await criarBuscarPensamentoPorIdHandler(repositorio)(criarEvento('404')),
    );

    expect(resposta.statusCode).toBe(404);
    expect(JSON.parse(resposta.body as string)).toEqual({
      error: {
        code: 'PENSAMENTO_NOT_FOUND',
        message: 'Pensamento não encontrado.',
      },
    });
    expect(repositorio.buscarPorId).toHaveBeenCalledWith(404);
  });

  it('propaga erro inesperado do repositório', async () => {
    const falha = new Error('falha interna');
    const repositorio = criarRepositorio();
    vi.mocked(repositorio.buscarPorId).mockRejectedValue(falha);

    await expect(
      criarBuscarPensamentoPorIdHandler(repositorio)(criarEvento('32')),
    ).rejects.toBe(falha);
  });
});
