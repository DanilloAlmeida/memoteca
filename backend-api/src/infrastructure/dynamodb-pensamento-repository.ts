import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  ScanCommand,
  UpdateCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';

import type {
  ParametrosListagemPensamentos,
  PensamentoRepository,
} from '../application/pensamento-repository.js';
import type { NovoPensamento, Pensamento } from '../domain/pensamento.js';

const ID_RESERVADO = 0;

export class ContadorIdsInvalidoError extends Error {
  constructor(message: string, readonly causa?: unknown) {
    super(message);
    this.name = 'ContadorIdsInvalidoError';
  }
}

export class DynamoDBPensamentoRepository implements PensamentoRepository {
  constructor(
    private readonly cliente: DynamoDBDocumentClient,
    private readonly nomeTabela: string,
  ) {}

  async listar(parametros?: ParametrosListagemPensamentos): Promise<Pensamento[]> {
    const itens: Pensamento[] = [];
    let exclusiveStartKey: Record<string, unknown> | undefined;

    do {
      const resposta = await this.cliente.send(
        new ScanCommand({
          TableName: this.nomeTabela,
          ...(exclusiveStartKey === undefined
            ? {}
            : { ExclusiveStartKey: exclusiveStartKey }),
        }),
      );

      itens.push(...((resposta.Items ?? []) as Pensamento[]));
      exclusiveStartKey = resposta.LastEvaluatedKey;
    } while (exclusiveStartKey !== undefined);

    const termo = parametros?.q?.trim();
    const filtroTextual = termo && termo.length >= 3 ? termo.toLowerCase() : undefined;

    return itens
      .filter((pensamento) => pensamento.id !== ID_RESERVADO)
      .filter((pensamento) => parametros?.favorito !== true || pensamento.favorito)
      .filter((pensamento) => {
        if (!filtroTextual) return true;

        return [pensamento.conteudo, pensamento.autoria, pensamento.modelo].some((campo) =>
          campo.toLowerCase().includes(filtroTextual),
        );
      });
  }

  async buscarPorId(id: number): Promise<Pensamento | undefined> {
    if (id === ID_RESERVADO) return undefined;

    const resposta = await this.cliente.send(
      new GetCommand({
        TableName: this.nomeTabela,
        Key: { id },
      }),
    );

    const item = resposta.Item as Pensamento | undefined;
    if (item?.id === ID_RESERVADO) return undefined;
    return item;
  }

  async criar(pensamento: NovoPensamento): Promise<Pensamento> {
    let novoId: unknown;
    try {
      const respostaContador = await this.cliente.send(
        new UpdateCommand({
          TableName: this.nomeTabela,
          Key: { id: ID_RESERVADO },
          UpdateExpression: 'ADD #ultimoId :incremento',
          ConditionExpression:
            'attribute_exists(#id) AND #id = :idReservado AND attribute_exists(#ultimoId) AND attribute_type(#ultimoId, :tipoNumero)',
          ExpressionAttributeNames: {
            '#id': 'id',
            '#ultimoId': 'ultimoId',
          },
          ExpressionAttributeValues: {
            ':incremento': 1,
            ':idReservado': ID_RESERVADO,
            ':tipoNumero': 'N',
          },
          ReturnValues: 'UPDATED_NEW',
        }),
      );
      novoId = respostaContador.Attributes?.ultimoId;
    } catch (erro) {
      if (erro instanceof ConditionalCheckFailedException) {
        throw new ContadorIdsInvalidoError(
          'O item reservado ou o atributo ultimoId está ausente ou inválido.',
          erro,
        );
      }
      throw erro;
    }

    if (typeof novoId !== 'number' || !Number.isSafeInteger(novoId) || novoId <= 0) {
      throw new ContadorIdsInvalidoError(
        'O DynamoDB retornou um ID inválido ao incrementar o contador.',
      );
    }

    const criado: Pensamento = {
      id: novoId,
      conteudo: pensamento.conteudo,
      autoria: pensamento.autoria,
      modelo: pensamento.modelo,
      favorito: pensamento.favorito,
    };

    await this.cliente.send(
      new PutCommand({
        TableName: this.nomeTabela,
        Item: criado,
        ConditionExpression: 'attribute_not_exists(#id)',
        ExpressionAttributeNames: {
          '#id': 'id',
        },
      }),
    );

    return criado;
  }

  async atualizar(pensamento: Pensamento): Promise<Pensamento | undefined> {
    if (pensamento.id === ID_RESERVADO) return undefined;

    try {
      const resposta = await this.cliente.send(
        new UpdateCommand({
          TableName: this.nomeTabela,
          Key: { id: pensamento.id },
          UpdateExpression:
            'SET #conteudo = :conteudo, #autoria = :autoria, #modelo = :modelo, #favorito = :favorito',
          ConditionExpression: 'attribute_exists(#id) AND #id <> :idReservado',
          ExpressionAttributeNames: {
            '#id': 'id',
            '#conteudo': 'conteudo',
            '#autoria': 'autoria',
            '#modelo': 'modelo',
            '#favorito': 'favorito',
          },
          ExpressionAttributeValues: {
            ':conteudo': pensamento.conteudo,
            ':autoria': pensamento.autoria,
            ':modelo': pensamento.modelo,
            ':favorito': pensamento.favorito,
            ':idReservado': ID_RESERVADO,
          },
          ReturnValues: 'ALL_NEW',
        }),
      );

      return resposta.Attributes as Pensamento | undefined;
    } catch (erro) {
      if (erro instanceof ConditionalCheckFailedException) return undefined;
      throw erro;
    }
  }

  async excluir(id: number): Promise<boolean> {
    if (id === ID_RESERVADO) return false;

    try {
      const resposta = await this.cliente.send(
        new DeleteCommand({
          TableName: this.nomeTabela,
          Key: { id },
          ConditionExpression: 'attribute_exists(#id) AND #id <> :idReservado',
          ExpressionAttributeNames: {
            '#id': 'id',
          },
          ExpressionAttributeValues: {
            ':idReservado': ID_RESERVADO,
          },
          ReturnValues: 'ALL_OLD',
        }),
      );

      return resposta.Attributes !== undefined;
    } catch (erro) {
      if (erro instanceof ConditionalCheckFailedException) return false;
      throw erro;
    }
  }
}
