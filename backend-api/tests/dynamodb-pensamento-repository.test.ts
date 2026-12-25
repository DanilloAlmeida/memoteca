import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  GetCommand,
  UpdateCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import { describe, expect, it, vi } from 'vitest';

import type { Pensamento } from '../src/domain/pensamento.js';
import { DynamoDBPensamentoRepository } from '../src/infrastructure/dynamodb-pensamento-repository.js';

function criarCliente() {
  return { send: vi.fn() } as unknown as DynamoDBDocumentClient;
}

function comandoEnviado(cliente: DynamoDBDocumentClient) {
  return vi.mocked(cliente.send).mock.calls[0]?.[0] as
    | GetCommand
    | UpdateCommand
    | DeleteCommand
    | undefined;
}

function erroCondicional() {
  return new ConditionalCheckFailedException({
    message: 'The conditional request failed',
    $metadata: { httpStatusCode: 400 },
  });
}

const pensamento: Pensamento = {
  id: 32,
  conteudo: 'Ideia atualizada',
  autoria: 'Ana',
  modelo: 'modelo2',
  favorito: true,
};

describe('DynamoDBPensamentoRepository', () => {
  describe('buscarPorId', () => {
    it('envia GetCommand com tabela e chave e retorna o pensamento', async () => {
      const cliente = criarCliente();
      vi.mocked(cliente.send).mockResolvedValue({ Item: pensamento } as never);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.buscarPorId(32)).resolves.toEqual(pensamento);

      const comando = comandoEnviado(cliente);
      expect(comando).toBeInstanceOf(GetCommand);
      expect(comando?.input).toEqual({ TableName: 'Memoteca', Key: { id: 32 } });
    });

    it('retorna undefined quando o item não existe', async () => {
      const cliente = criarCliente();
      vi.mocked(cliente.send).mockResolvedValue({} as never);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.buscarPorId(32)).resolves.toBeUndefined();
    });

    it('não consulta nem retorna o item reservado id=0', async () => {
      const cliente = criarCliente();
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.buscarPorId(0)).resolves.toBeUndefined();
      expect(cliente.send).not.toHaveBeenCalled();
    });

    it('não retorna um item reservado caso seja recebido na resposta', async () => {
      const cliente = criarCliente();
      vi.mocked(cliente.send).mockResolvedValue({ Item: { id: 0 } } as never);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.buscarPorId(32)).resolves.toBeUndefined();
    });
  });

  describe('atualizar', () => {
    it('atualiza e retorna os atributos novos sem incluir o ID na expressão de escrita', async () => {
      const cliente = criarCliente();
      vi.mocked(cliente.send).mockResolvedValue({ Attributes: pensamento } as never);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.atualizar(pensamento)).resolves.toEqual(pensamento);

      const comando = comandoEnviado(cliente);
      expect(comando).toBeInstanceOf(UpdateCommand);
      expect(comando?.input).toMatchObject({
        TableName: 'Memoteca',
        Key: { id: 32 },
        ConditionExpression: 'attribute_exists(#id) AND #id <> :idReservado',
        ExpressionAttributeValues: {
          ':conteudo': pensamento.conteudo,
          ':autoria': pensamento.autoria,
          ':modelo': pensamento.modelo,
          ':favorito': pensamento.favorito,
          ':idReservado': 0,
        },
        ReturnValues: 'ALL_NEW',
      });
      const comandoUpdate = comando as UpdateCommand | undefined;
      expect(comandoUpdate?.input.UpdateExpression).not.toContain('#id =');
      expect(comandoUpdate?.input.ExpressionAttributeValues).not.toHaveProperty(':id');
    });

    it('não envia atualização para o item reservado id=0', async () => {
      const cliente = criarCliente();
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.atualizar({ ...pensamento, id: 0 })).resolves.toBeUndefined();
      expect(cliente.send).not.toHaveBeenCalled();
    });

    it('retorna undefined quando UpdateCommand não devolve atributos', async () => {
      const cliente = criarCliente();
      vi.mocked(cliente.send).mockResolvedValue({} as never);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.atualizar(pensamento)).resolves.toBeUndefined();
    });

    it('converte ConditionalCheckFailedException em pensamento inexistente', async () => {
      const cliente = criarCliente();
      vi.mocked(cliente.send).mockRejectedValue(erroCondicional());
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.atualizar(pensamento)).resolves.toBeUndefined();
    });

    it('propaga erros inesperados', async () => {
      const falha = new Error('falha de rede');
      const cliente = criarCliente();
      vi.mocked(cliente.send).mockRejectedValue(falha);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.atualizar(pensamento)).rejects.toBe(falha);
    });
  });

  describe('excluir', () => {
    it('envia DeleteCommand condicionado e retorna true com ALL_OLD', async () => {
      const cliente = criarCliente();
      vi.mocked(cliente.send).mockResolvedValue({ Attributes: pensamento } as never);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.excluir(32)).resolves.toBe(true);

      const comando = comandoEnviado(cliente);
      expect(comando).toBeInstanceOf(DeleteCommand);
      expect(comando?.input).toEqual({
        TableName: 'Memoteca',
        Key: { id: 32 },
        ConditionExpression: 'attribute_exists(#id) AND #id <> :idReservado',
        ExpressionAttributeNames: { '#id': 'id' },
        ExpressionAttributeValues: { ':idReservado': 0 },
        ReturnValues: 'ALL_OLD',
      });
    });

    it('retorna false quando nenhum atributo anterior é devolvido', async () => {
      const cliente = criarCliente();
      vi.mocked(cliente.send).mockResolvedValue({} as never);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.excluir(404)).resolves.toBe(false);
    });

    it('não envia exclusão para o item reservado id=0', async () => {
      const cliente = criarCliente();
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.excluir(0)).resolves.toBe(false);
      expect(cliente.send).not.toHaveBeenCalled();
    });

    it('converte falha da condição de existência em false', async () => {
      const cliente = criarCliente();
      vi.mocked(cliente.send).mockRejectedValue(erroCondicional());
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.excluir(404)).resolves.toBe(false);
    });

    it('propaga erros inesperados', async () => {
      const falha = new Error('falha de rede');
      const cliente = criarCliente();
      vi.mocked(cliente.send).mockRejectedValue(falha);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.excluir(32)).rejects.toBe(falha);
    });
  });
});
