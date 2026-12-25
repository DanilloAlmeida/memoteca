import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

const clienteDynamoDB = new DynamoDBClient({});

export const dynamoDBDocumentClient = DynamoDBDocumentClient.from(
  clienteDynamoDB,
  {
    marshallOptions: {
      removeUndefinedValues: true,
    },
  },
);
