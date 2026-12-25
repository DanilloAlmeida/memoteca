import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  GetCommand,
  UpdateCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';

import type { PensamentoRepository } from '../application/pensamento-repository.js';
import type { NovoPensamento, Pensamento } from '../domain/pensamento.js';

const ID_RESERVADO = 0;

export class DynamoDBPensamentoRepository implements PensamentoRepository {
  constructor(
    private readonly cliente: DynamoDBDocumentClient,
    private readonly nomeTabela: string,
  ) {}

  async listar(): Promise<Pensamento[]> {
    throw new Error('A operação listar ainda não foi implementada.');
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

  async criar(_pensamento: NovoPensamento): Promise<Pensamento> {
    throw new Error('A operação criar ainda não foi implementada.');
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
