import { describe, expect, it, vi } from 'vitest';

const {
  DynamoDBClientMock,
  documentClientMock,
  fromMock,
  createdClientOptions,
  createdClientInstances,
  documentClientArguments,
} = vi.hoisted(() => {
  const documentClientMock = { tipo: 'document-client-mock' };
  const createdClientOptions: unknown[] = [];
  const createdClientInstances: unknown[] = [];
  const documentClientArguments: unknown[][] = [];
  class DynamoDBClientMock {
    constructor(options: unknown) {
      createdClientOptions.push(options);
      createdClientInstances.push(this);
    }
  }
  return {
    DynamoDBClientMock,
    documentClientMock,
    fromMock: vi.fn((...args: unknown[]) => {
      documentClientArguments.push(args);
      return documentClientMock;
    }),
    createdClientOptions,
    createdClientInstances,
    documentClientArguments,
  };
});

vi.mock('@aws-sdk/client-dynamodb', () => ({
  DynamoDBClient: DynamoDBClientMock,
}));

vi.mock('@aws-sdk/lib-dynamodb', () => ({
  DynamoDBDocumentClient: {
    from: fromMock,
  },
}));

import { dynamoDBDocumentClient } from '../src/infrastructure/dynamodb-client.js';

describe('dynamoDBDocumentClient', () => {
  it('cria os clientes uma vez e configura o marshalling para remover undefined', () => {
    expect(createdClientOptions).toEqual([{}]);
    expect(documentClientArguments).toHaveLength(1);
    expect(documentClientArguments[0]?.[0]).toBe(createdClientInstances[0]);
    expect(documentClientArguments[0]?.[1]).toEqual({
      marshallOptions: {
        removeUndefinedValues: true,
      },
    });
    expect(dynamoDBDocumentClient).toBe(documentClientMock);
  });
});
