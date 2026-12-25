import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { describe, expect, it, vi } from 'vitest';

import type { Pensamento } from '../src/domain/pensamento.js';
import type { PensamentoRepository } from '../src/application/pensamento-repository.js';
import { ErroValidacao } from '../src/application/criar-pensamento.js';
import { atualizarPensamentoHandler } from '../src/handlers/atualizar-pensamento.js';

function exigirResposta(resposta: APIGatewayProxyResultV2) {
  if (typeof resposta === 'string') throw new Error('Resposta inesperada em formato string.');
  return resposta;
}

function respostaJson(resposta: APIGatewayProxyResultV2) {
  return JSON.parse(exigirResposta(resposta).body as string) as unknown;
}

function evento(id?: string, body?: string): APIGatewayProxyEventV2 {
  return {
    version: '2.0', routeKey: 'PUT /pensamentos/{id}', rawPath: `/pensamentos/${id ?? ''}`,
    rawQueryString: '', headers: {}, requestContext: {} as APIGatewayProxyEventV2['requestContext'],
    isBase64Encoded: false, pathParameters: id === undefined ? undefined : { id }, body,
  } as APIGatewayProxyEventV2;
}

function repositorio(): PensamentoRepository {
  return {
    listar: vi.fn(), buscarPorId: vi.fn(), criar: vi.fn(),
    atualizar: vi.fn().mockImplementation(async (pensamento: Pensamento) => pensamento),
    excluir: vi.fn(),
  };
}

const campos = { conteudo: 'Ideia atualizada', autoria: 'Ana', modelo: 'modelo2', favorito: true };
const atualizado: Pensamento = { ...campos, id: 32 };

describe('atualizarPensamentoHandler', () => {
  it('atualiza com HTTP 200 e retorna o pensamento completo', async () => {
    const repo = repositorio();
    const resposta = exigirResposta(await atualizarPensamentoHandler(repo)(evento('32', JSON.stringify(campos))));
    expect(resposta.statusCode).toBe(200);
    expect(respostaJson(resposta)).toEqual(atualizado);
    expect(repo.atualizar).toHaveBeenCalledWith(atualizado);
  });

  it('usa o ID da URL ao encaminhar o pensamento ao repositório', async () => {
    const repo = repositorio();
    await atualizarPensamentoHandler(repo)(evento('57', JSON.stringify(campos)));
    expect(repo.atualizar).toHaveBeenCalledWith({ ...campos, id: 57 });
  });

  it.each([
    ['body ausente', undefined, 'INVALID_REQUEST_BODY'], ['body vazio', '', 'INVALID_REQUEST_BODY'],
    ['JSON inválido', '{', 'INVALID_JSON'], ['array', '[]', 'INVALID_REQUEST_BODY'],
    ['null', 'null', 'INVALID_REQUEST_BODY'],
    ['string primitiva', '"texto"', 'INVALID_REQUEST_BODY'],
    ['número primitivo', '3', 'INVALID_REQUEST_BODY'],
    ['booleano primitivo', 'true', 'INVALID_REQUEST_BODY'],
    ['conteudo ausente', JSON.stringify({ autoria: 'Ana', modelo: 'modelo1', favorito: false }), 'INVALID_REQUEST_BODY'],
    ['autoria ausente', JSON.stringify({ conteudo: 'x', modelo: 'modelo1', favorito: false }), 'INVALID_REQUEST_BODY'],
    ['modelo ausente', JSON.stringify({ conteudo: 'x', autoria: 'Ana', favorito: false }), 'INVALID_REQUEST_BODY'],
    ['favorito ausente', JSON.stringify({ conteudo: 'x', autoria: 'Ana', modelo: 'modelo1' }), 'INVALID_REQUEST_BODY'],
    ['conteudo com tipo incorreto', JSON.stringify({ ...campos, conteudo: 1 }), 'INVALID_REQUEST_BODY'],
    ['autoria com tipo incorreto', JSON.stringify({ ...campos, autoria: null }), 'INVALID_REQUEST_BODY'],
    ['modelo com tipo incorreto', JSON.stringify({ ...campos, modelo: false }), 'INVALID_REQUEST_BODY'],
    ['favorito com tipo incorreto', JSON.stringify({ ...campos, favorito: 'true' }), 'INVALID_REQUEST_BODY'],
    ['ID no body', JSON.stringify({ ...campos, id: 77 }), 'INVALID_REQUEST_BODY'],
  ])('retorna HTTP 400 para %s', async (_caso, body, code) => {
    const repo = repositorio();
    const resposta = exigirResposta(await atualizarPensamentoHandler(repo)(evento('32', body)));
    expect(resposta.statusCode).toBe(400);
    expect(respostaJson(resposta)).toMatchObject({ error: { code, message: expect.any(String) } });
    expect(repo.atualizar).not.toHaveBeenCalled();
  });

  it.each([
    ['ausente', undefined], ['vazio', ''], ['zero', '0'], ['negativo', '-1'],
    ['decimal', '1.5'], ['não numérico', 'abc'], ['acima do limite seguro', '9007199254740992'],
  ])('retorna HTTP 400 para ID de caminho %s', async (_caso, id) => {
    const repo = repositorio();
    const resposta = exigirResposta(await atualizarPensamentoHandler(repo)(evento(id, JSON.stringify(campos))));
    expect(resposta.statusCode).toBe(400);
    expect(respostaJson(resposta)).toMatchObject({ error: { code: 'INVALID_PATH_PARAMETER' } });
    expect(repo.atualizar).not.toHaveBeenCalled();
  });

  it('retorna HTTP 404 quando o pensamento não existe', async () => {
    const repo = repositorio();
    vi.mocked(repo.atualizar).mockResolvedValue(undefined);
    const resposta = exigirResposta(await atualizarPensamentoHandler(repo)(evento('32', JSON.stringify(campos))));
    expect(resposta.statusCode).toBe(404);
    expect(respostaJson(resposta)).toEqual({ error: { code: 'PENSAMENTO_NOT_FOUND', message: 'Pensamento não encontrado.' } });
  });

  it('mapeia erros de validação do caso de uso para HTTP 400', async () => {
    const repo = repositorio();
    vi.mocked(repo.atualizar).mockRejectedValue(new ErroValidacao('dados inválidos'));
    const resposta = exigirResposta(await atualizarPensamentoHandler(repo)(evento('32', JSON.stringify(campos))));
    expect(resposta.statusCode).toBe(400);
    expect(respostaJson(resposta)).toEqual({ error: { code: 'VALIDATION_ERROR', message: 'dados inválidos' } });
  });

  it('propaga erros inesperados do repositório', async () => {
    const falha = new Error('falha interna');
    const repo = repositorio();
    vi.mocked(repo.atualizar).mockRejectedValue(falha);
    await expect(atualizarPensamentoHandler(repo)(evento('32', JSON.stringify(campos)))).rejects.toBe(falha);
  });
});
