import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyResultV2,
} from 'aws-lambda';
import { describe, expect, it, vi } from 'vitest';

import type { Pensamento } from '../src/domain/pensamento.js';
import type { PensamentoRepository } from '../src/application/pensamento-repository.js';
import { criarListarPensamentosHandler } from '../src/handlers/listar-pensamentos.js';

function exigirRespostaJson(resposta: APIGatewayProxyResultV2) {
  if (typeof resposta === 'string') {
    throw new Error('A resposta esperada deve ser um objeto JSON.');
  }

  return resposta;
}

function criarEvento(query: Record<string, string> = {}, rawQueryString?: string) {
  return {
    version: '2.0',
    routeKey: 'GET /pensamentos',
    rawPath: '/pensamentos',
    rawQueryString: rawQueryString ?? new URLSearchParams(query).toString(),
    headers: {},
    requestContext: {} as APIGatewayProxyEventV2['requestContext'],
    isBase64Encoded: false,
    queryStringParameters: query,
  } as APIGatewayProxyEventV2;
}

function criarRepositorio(pensamentos: Pensamento[] = []) {
  const repositorio: PensamentoRepository = {
    listar: vi.fn().mockResolvedValue(pensamentos),
    buscarPorId: vi.fn(),
    criar: vi.fn(),
    atualizar: vi.fn(),
    excluir: vi.fn(),
  };

  return repositorio;
}

describe('criarListarPensamentosHandler', () => {
  it('lista sem parâmetros usando os valores padrão e retorna JSON 200', async () => {
    const repositorio = criarRepositorio();
    const resposta = exigirRespostaJson(
      await criarListarPensamentosHandler(repositorio)(criarEvento()),
    );

    expect(resposta).toMatchObject({
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: '[]',
    });
    expect(repositorio.listar).toHaveBeenCalledWith({});
  });

  it('preserva pensamentos no conteúdo JSON de uma requisição válida', async () => {
    const pensamentos = [{ id: 3, conteudo: 'Memória', autoria: 'Ana', modelo: 'angular', favorito: true }];
    const repositorio = criarRepositorio(pensamentos);
    const resposta = exigirRespostaJson(
      await criarListarPensamentosHandler(repositorio)(
        criarEvento({ q: '   ' }),
      ),
    );

    expect(resposta.statusCode).toBe(200);
    expect(JSON.parse(resposta.body as string)).toEqual(pensamentos);
    expect(repositorio.listar).toHaveBeenCalledWith({});
  });

  it('encaminha paginação válida ao caso de uso', async () => {
    const pensamentos = Array.from({ length: 12 }, (_, indice) => ({
      id: indice + 1,
      conteudo: `Pensamento ${indice + 1}`,
      autoria: 'Ana',
      modelo: 'angular',
      favorito: false,
    }));
    const repositorio = criarRepositorio(pensamentos);
    const resposta = exigirRespostaJson(
      await criarListarPensamentosHandler(repositorio)(
        criarEvento({ _page: '2', _limit: '3' }),
      ),
    );

    expect(repositorio.listar).toHaveBeenCalledWith({});
    expect(JSON.parse(resposta.body as string).map((item: Pensamento) => item.id)).toEqual([
      9, 8, 7,
    ]);
  });

  it('aplica busca textual com trim quando tem pelo menos três caracteres', async () => {
    const repositorio = criarRepositorio();
    await criarListarPensamentosHandler(repositorio)(
      criarEvento({ q: '  lembrança  ' }),
    );

    expect(repositorio.listar).toHaveBeenCalledWith({ q: 'lembrança' });
  });

  it.each(['true', 'false'] as const)(
    'encaminha favorito=%s ao caso de uso',
    async (valor) => {
      const repositorio = criarRepositorio();
      await criarListarPensamentosHandler(repositorio)(
        criarEvento({ favorito: valor }),
      );

      expect(repositorio.listar).toHaveBeenCalledWith({ favorito: valor === 'true' });
    },
  );

  it.each([
    ['parâmetro repetido', { _page: '1' }, '_page=1&_page=2'],
    ['página inválida', { _page: '0' }, '_page=0'],
    ['limite acima do máximo', { _limit: '101' }, '_limit=101'],
    ['favorito inválido', { favorito: 'sim' }, 'favorito=sim'],
  ])('retorna HTTP 400 para %s sem executar o caso de uso', async (_caso, query, raw) => {
    const repositorio = criarRepositorio();
    const resposta = exigirRespostaJson(
      await criarListarPensamentosHandler(repositorio)(
        criarEvento(query, raw),
      ),
    );

    expect(resposta.statusCode).toBe(400);
    expect(resposta.headers).toMatchObject({ 'Content-Type': 'application/json' });
    expect(JSON.parse(resposta.body as string)).toMatchObject({
      error: {
        code: 'INVALID_QUERY_PARAMETER',
        message: expect.any(String),
      },
    });
    expect(JSON.parse(resposta.body as string).error.message.length).toBeGreaterThan(0);
    expect(repositorio.listar).not.toHaveBeenCalled();
  });

  it.each(['ab', ' x '])(
    'ignora busca textual menor que três caracteres: "%s"',
    async (q) => {
      const repositorio = criarRepositorio();
      await criarListarPensamentosHandler(repositorio)(criarEvento({ q }));

      expect(repositorio.listar).toHaveBeenCalledWith({});
    },
  );

  it('propaga falha inesperada do caso de uso', async () => {
    const falha = new Error('falha interna');
    const repositorio = criarRepositorio();
    vi.mocked(repositorio.listar).mockRejectedValue(falha);

    await expect(
      criarListarPensamentosHandler(repositorio)(criarEvento()),
    ).rejects.toBe(falha);
  });
});
