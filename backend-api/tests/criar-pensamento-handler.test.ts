import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { describe, expect, it, vi } from 'vitest';

import type { Pensamento } from '../src/domain/pensamento.js';
import type { PensamentoRepository } from '../src/application/pensamento-repository.js';
import { criarPensamentoHandler } from '../src/handlers/criar-pensamento.js';

function exigirResposta(resposta: APIGatewayProxyResultV2) {
  if (typeof resposta === 'string') throw new Error('Resposta inesperada em formato string.');
  return resposta;
}

function respostaJson(resposta: APIGatewayProxyResultV2) {
  return JSON.parse(exigirResposta(resposta).body as string) as unknown;
}

function evento(body?: string, isBase64Encoded = false): APIGatewayProxyEventV2 {
  return {
    version: '2.0', routeKey: 'POST /pensamentos', rawPath: '/pensamentos',
    rawQueryString: '', headers: {}, requestContext: {} as APIGatewayProxyEventV2['requestContext'],
    isBase64Encoded, body,
  } as APIGatewayProxyEventV2;
}

function repositorio(): PensamentoRepository {
  return {
    listar: vi.fn(), buscarPorId: vi.fn(),
    criar: vi.fn().mockImplementation(async (dados) => ({ ...dados, id: 41 })),
    atualizar: vi.fn(), excluir: vi.fn(),
  };
}

const valido = { conteudo: 'Uma ideia', autoria: 'Ana', modelo: 'modelo1', favorito: false };
const criado: Pensamento = { ...valido, id: 41 };

describe('criarPensamentoHandler', () => {
  it('cria pensamento com HTTP 201 e retorna o objeto com ID', async () => {
    const repo = repositorio();
    const resposta = exigirResposta(await criarPensamentoHandler(repo)(evento(JSON.stringify(valido))));
    expect(resposta.statusCode).toBe(201);
    expect(respostaJson(resposta)).toEqual(criado);
    expect(repo.criar).toHaveBeenCalledWith(valido);
    expect(repo.criar).toHaveBeenCalledWith(expect.not.objectContaining({ id: expect.anything() }));
  });

  it('decodifica Base64 válido com JSON válido', async () => {
    const repo = repositorio();
    const body = Buffer.from(JSON.stringify(valido)).toString('base64');
    const resposta = exigirResposta(await criarPensamentoHandler(repo)(evento(body, true)));
    expect(resposta.statusCode).toBe(201);
    expect(respostaJson(resposta)).toEqual(criado);
    expect(repo.criar).toHaveBeenCalledWith(valido);
  });

  it.each([
    ['caracteres não permitidos', 'eyJ4IjoiIn0$='],
    ['padding inválido', 'eyJ4IjoiIn0==='],
  ])('rejeita Base64 com %s', async (_caso, body) => {
    const repo = repositorio();
    const resposta = exigirResposta(await criarPensamentoHandler(repo)(evento(body, true)));
    expect(resposta.statusCode).toBe(400);
    expect(respostaJson(resposta)).toMatchObject({ error: { code: 'INVALID_BASE64', message: expect.any(String) } });
    expect(repo.criar).not.toHaveBeenCalled();
  });

  it('rejeita Base64 válido cujo conteúdo não é JSON', async () => {
    const repo = repositorio();
    const body = Buffer.from('isto não é JSON').toString('base64');
    const resposta = exigirResposta(await criarPensamentoHandler(repo)(evento(body, true)));
    expect(resposta.statusCode).toBe(400);
    expect(respostaJson(resposta)).toMatchObject({ error: { code: 'INVALID_JSON', message: expect.any(String) } });
    expect(repo.criar).not.toHaveBeenCalled();
  });

  it.each([
    ['ausente', undefined], ['JSON inválido', '{'], ['array', '[]'], ['null', 'null'],
    ['campos ausentes', JSON.stringify({ conteudo: 'x' })],
    ['tipos incorretos', JSON.stringify({ ...valido, favorito: 'false' })],
    ['ID do cliente', JSON.stringify({ ...valido, id: 7 })],
  ])('retorna HTTP 400 para %s', async (_caso, body) => {
    const repo = repositorio();
    const resposta = exigirResposta(await criarPensamentoHandler(repo)(evento(body)));
    expect(resposta.statusCode).toBe(400);
    expect(respostaJson(resposta)).toMatchObject({ error: { code: expect.any(String), message: expect.any(String) } });
    expect(repo.criar).not.toHaveBeenCalled();
  });

  it('mapeia erros de validação do caso de uso para HTTP 400', async () => {
    const repo = repositorio();
    const resposta = exigirResposta(await criarPensamentoHandler(repo)(evento(JSON.stringify({ ...valido, conteudo: '  ' }))));
    expect(resposta.statusCode).toBe(400);
    expect(respostaJson(resposta)).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('propaga erros inesperados do repositório', async () => {
    const falha = new Error('falha interna');
    const repo = repositorio();
    vi.mocked(repo.criar).mockRejectedValue(falha);
    await expect(criarPensamentoHandler(repo)(evento(JSON.stringify(valido)))).rejects.toBe(falha);
  });
});
