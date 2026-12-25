import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  ScanCommand,
  UpdateCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import { describe, expect, it, vi } from 'vitest';

import type { NovoPensamento, Pensamento } from '../src/domain/pensamento.js';
import {
  ContadorIdsInvalidoError,
  DynamoDBPensamentoRepository,
} from '../src/infrastructure/dynamodb-pensamento-repository.js';

function criarCliente() {
  return { send: vi.fn() } as unknown as DynamoDBDocumentClient;
}

function comandoEnviado(cliente: DynamoDBDocumentClient) {
  return vi.mocked(cliente.send).mock.calls[0]?.[0] as
    | GetCommand
    | UpdateCommand
    | DeleteCommand
    | PutCommand
    | ScanCommand
    | undefined;
}

function comandosEnviados(cliente: DynamoDBDocumentClient) {
  return vi.mocked(cliente.send).mock.calls.map(([comando]) => comando) as Array<
    GetCommand | UpdateCommand | DeleteCommand | PutCommand | ScanCommand
  >;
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

const novoPensamento: NovoPensamento = {
  conteudo: 'Nova ideia',
  autoria: 'Ana',
  modelo: 'modelo1',
  favorito: false,
};

describe('DynamoDBPensamentoRepository', () => {
  describe('listar', () => {
    it('consulta uma página e informa a tabela configurada', async () => {
      const cliente = criarCliente();
      vi.mocked(cliente.send).mockResolvedValue({ Items: [pensamento] } as never);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.listar()).resolves.toEqual([pensamento]);

      expect(cliente.send).toHaveBeenCalledTimes(1);
      const comando = comandoEnviado(cliente);
      expect(comando).toBeInstanceOf(ScanCommand);
      expect(comando?.input).toEqual({ TableName: 'Memoteca' });
    });

    it('percorre todas as páginas usando LastEvaluatedKey como ExclusiveStartKey', async () => {
      const chaveSeguinte = { id: 10 };
      const primeiro = { ...pensamento, id: 10 };
      const segundo = { ...pensamento, id: 9 };
      const cliente = criarCliente();
      vi.mocked(cliente.send)
        .mockResolvedValueOnce({ Items: [primeiro], LastEvaluatedKey: chaveSeguinte } as never)
        .mockResolvedValueOnce({ Items: [segundo] } as never);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.listar()).resolves.toEqual([primeiro, segundo]);

      const comandos = comandosEnviados(cliente);
      expect(comandos).toHaveLength(2);
      expect(comandos[0]).toBeInstanceOf(ScanCommand);
      expect(comandos[0]?.input).toEqual({ TableName: 'Memoteca' });
      expect(comandos[1]?.input).toEqual({
        TableName: 'Memoteca',
        ExclusiveStartKey: chaveSeguinte,
      });
    });

    it('continua a paginação quando uma página não tem itens, mas possui cursor', async () => {
      const chaveSeguinte = { id: 10 };
      const ultimo = { ...pensamento, id: 9 };
      const cliente = criarCliente();
      vi.mocked(cliente.send)
        .mockResolvedValueOnce({ Items: [], LastEvaluatedKey: chaveSeguinte } as never)
        .mockResolvedValueOnce({ Items: [ultimo] } as never);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.listar()).resolves.toEqual([ultimo]);
      expect(cliente.send).toHaveBeenCalledTimes(2);
      expect(comandosEnviados(cliente)[1]?.input).toMatchObject({
        ExclusiveStartKey: chaveSeguinte,
      });
    });

    it('acumula os itens de todas as páginas e exclui o item reservado id=0', async () => {
      const itemReservado = { id: 0 } as Pensamento;
      const primeiro = { ...pensamento, id: 32 };
      const segundo = { ...pensamento, id: 31 };
      const cliente = criarCliente();
      vi.mocked(cliente.send)
        .mockResolvedValueOnce({
          Items: [itemReservado, primeiro],
          LastEvaluatedKey: { id: 31 },
        } as never)
        .mockResolvedValueOnce({ Items: [segundo] } as never);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.listar()).resolves.toEqual([primeiro, segundo]);
    });

    it('retorna lista vazia quando não há pensamentos', async () => {
      const cliente = criarCliente();
      vi.mocked(cliente.send).mockResolvedValue({ Items: [] } as never);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.listar()).resolves.toEqual([]);
    });

    it('propaga erros inesperados do DynamoDB', async () => {
      const falha = new Error('falha no Scan');
      const cliente = criarCliente();
      vi.mocked(cliente.send).mockRejectedValue(falha);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.listar()).rejects.toBe(falha);
    });

    it('preserva filtros textuais e de favorito do repositório em memória', async () => {
      const correspondencia = {
        ...pensamento,
        id: 32,
        conteudo: 'Angular no backend',
        favorito: true,
      };
      const naoFavorito = { ...pensamento, id: 31, conteudo: 'Angular outra', favorito: false };
      const cliente = criarCliente();
      vi.mocked(cliente.send).mockResolvedValue({
        Items: [correspondencia, naoFavorito],
      } as never);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(
        repositorio.listar({ q: '  ANG  ', favorito: true }),
      ).resolves.toEqual([correspondencia]);
      await expect(repositorio.listar({ q: 'an', favorito: false })).resolves.toEqual([
        correspondencia,
        naoFavorito,
      ]);
    });
  });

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

  describe('criar', () => {
    it('incrementa o contador e cria o pensamento com ID 32', async () => {
      const cliente = criarCliente();
      vi.mocked(cliente.send)
        .mockResolvedValueOnce({ Attributes: { ultimoId: 32 } } as never)
        .mockResolvedValueOnce({} as never);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.criar(novoPensamento)).resolves.toEqual({
        id: 32,
        ...novoPensamento,
      });

      expect(cliente.send).toHaveBeenCalledTimes(2);
      expect(comandosEnviados(cliente)[0]).toBeInstanceOf(UpdateCommand);
      expect(comandosEnviados(cliente)[1]).toBeInstanceOf(PutCommand);
    });

    it('usa ADD para incrementar atomicamente o contador com ReturnValues UPDATED_NEW', async () => {
      const cliente = criarCliente();
      vi.mocked(cliente.send)
        .mockResolvedValueOnce({ Attributes: { ultimoId: 32 } } as never)
        .mockResolvedValueOnce({} as never);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await repositorio.criar(novoPensamento);

      const comando = comandosEnviados(cliente)[0] as UpdateCommand;
      expect(comando.input).toEqual({
        TableName: 'Memoteca',
        Key: { id: 0 },
        UpdateExpression: 'ADD #ultimoId :incremento',
        ConditionExpression:
          'attribute_exists(#id) AND #id = :idReservado AND attribute_exists(#ultimoId) AND attribute_type(#ultimoId, :tipoNumero)',
        ExpressionAttributeNames: {
          '#id': 'id',
          '#ultimoId': 'ultimoId',
        },
        ExpressionAttributeValues: {
          ':incremento': 1,
          ':idReservado': 0,
          ':tipoNumero': 'N',
        },
        ReturnValues: 'UPDATED_NEW',
      });
    });

    it('insere somente os campos do pensamento e impede sobrescrita do ID', async () => {
      const cliente = criarCliente();
      vi.mocked(cliente.send)
        .mockResolvedValueOnce({ Attributes: { ultimoId: 32 } } as never)
        .mockResolvedValueOnce({} as never);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await repositorio.criar(novoPensamento);

      const comando = comandosEnviados(cliente)[1] as PutCommand;
      expect(comando.input).toEqual({
        TableName: 'Memoteca',
        Item: { id: 32, ...novoPensamento },
        ConditionExpression: 'attribute_not_exists(#id)',
        ExpressionAttributeNames: { '#id': 'id' },
      });
    });

    it.each([
      ['item reservado ausente', 'O item reservado'],
      ['ultimoId ausente', 'ultimoId'],
      ['ultimoId não numérico', 'ultimoId'],
    ])('falha explicitamente quando o contador está inválido (%s)', async () => {
      const cliente = criarCliente();
      vi.mocked(cliente.send).mockRejectedValue(erroCondicional());
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.criar(novoPensamento)).rejects.toBeInstanceOf(
        ContadorIdsInvalidoError,
      );
      expect(cliente.send).toHaveBeenCalledTimes(1);
      expect(comandosEnviados(cliente)[0]).toBeInstanceOf(UpdateCommand);
    });

    it.each([undefined, 0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, '32'])(
      'interrompe a criação quando o DynamoDB retorna ID inválido (%s)',
      async (id) => {
        const cliente = criarCliente();
        vi.mocked(cliente.send).mockResolvedValueOnce({
          Attributes: id === undefined ? {} : { ultimoId: id },
        } as never);
        const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

        await expect(repositorio.criar(novoPensamento)).rejects.toBeInstanceOf(
          ContadorIdsInvalidoError,
        );
        expect(cliente.send).toHaveBeenCalledTimes(1);
        expect(comandosEnviados(cliente)[0]).toBeInstanceOf(UpdateCommand);
      },
    );

    it('propaga erro inesperado durante o incremento', async () => {
      const falha = new Error('falha de rede');
      const cliente = criarCliente();
      vi.mocked(cliente.send).mockRejectedValue(falha);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.criar(novoPensamento)).rejects.toBe(falha);
      expect(cliente.send).toHaveBeenCalledTimes(1);
    });

    it('propaga erro da inserção sem tentar reverter o contador', async () => {
      const falha = new Error('falha ao inserir pensamento');
      const cliente = criarCliente();
      vi.mocked(cliente.send)
        .mockResolvedValueOnce({ Attributes: { ultimoId: 32 } } as never)
        .mockRejectedValueOnce(falha);
      const repositorio = new DynamoDBPensamentoRepository(cliente, 'Memoteca');

      await expect(repositorio.criar(novoPensamento)).rejects.toBe(falha);
      expect(cliente.send).toHaveBeenCalledTimes(2);
      expect(comandosEnviados(cliente)[0]).toBeInstanceOf(UpdateCommand);
      expect(comandosEnviados(cliente)[1]).toBeInstanceOf(PutCommand);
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
