# Memoteca Backend API

Novo backend da Memoteca, preparado para AWS Lambda com Node.js e TypeScript, API Gateway HTTP API e DynamoDB. Esta etapa cria a estrutura inicial; os endpoints CRUD e o acesso real ao DynamoDB ainda não estão implementados. O diretório `../backend/` continua sendo o JSON Server de referência e alternativa local.

## Runtime

Runtime recomendado: **Node.js 24 (`nodejs24.x`)**, também instalado no ambiente local. A tabela de runtimes gerenciados da [documentação oficial do AWS Lambda](https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtimes.html) lista Node.js 24 em Amazon Linux 2023 como suportado; na consulta de 21/12/2026, sua data de descontinuação indicada é 30/04/2028. Revalidar antes de deploy, pois a lista de runtimes muda.

## Estrutura

```text
backend-api/
├── src/
│   ├── application/       # casos de uso e coordenação entre domínio e portas
│   ├── domain/            # entidades, tipos e regras independentes de serviços
│   ├── handlers/          # adaptadores de entrada para eventos HTTP/Lambda
│   └── infrastructure/    # adaptadores externos, incluindo futuro repositório DynamoDB
├── tests/                 # testes unitários e, futuramente, integração isolada
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

As pastas de código começam vazias intencionalmente. Casos de uso devem depender de uma interface de repositório definida na camada de aplicação ou domínio; a implementação em memória pode ser injetada nos testes, enquanto o adaptador DynamoDB ficará em `infrastructure`. Assim, os casos de uso poderão ser testados sem conta AWS ou tabela real. Nenhuma integração DynamoDB ou operação CRUD foi criada nesta etapa.

O contrato da API seguirá `docs/architecture/dynamodb-api-specification.md`: `/pensamentos`, campos atuais e IDs numéricos. O frontend não foi alterado.

## Dependências planejadas

As dependências estão declaradas, mas **não foram instaladas** e nenhum lockfile foi gerado nesta etapa.

| Pacote | Tipo | Motivo |
|---|---|---|
| `typescript` | desenvolvimento | Verificação de tipos e compilação do código-fonte. |
| `@types/node` | desenvolvimento | Tipos das APIs do Node.js 24. |
| `@types/aws-lambda` | desenvolvimento | Tipos dos eventos e handlers Lambda. |
| `@aws-sdk/client-dynamodb` | produção | Cliente base DynamoDB v3, necessário ao adaptador futuro. |
| `@aws-sdk/lib-dynamodb` | produção | Document Client v3, com objetos JavaScript e marshalling. |
| `vitest` | desenvolvimento | Execução de testes unitários em Node.js e mocks. |
| `esbuild` | desenvolvimento | Empacotamento rápido de handlers TypeScript em CommonJS para Lambda Node.js 24. |

O SDK v3 fica como dependência explícita do pacote para builds reproduzíveis, sem depender da versão que o runtime Lambda eventualmente inclui. `packages=external` mantém os pacotes externos para instalação junto ao artefato de deploy. Não foi adicionada biblioteca HTTP, framework de validação, LocalStack ou ferramenta de infraestrutura nesta preparação.

## Comandos previstos

Na pasta `backend-api/`, após instalar as dependências:

```bash
npm install
npm run typecheck
npm test
npm run build
```

`npm run test:watch` executa os testes em modo de observação. `npm run build` limpa `dist/` e empacota cada handler encontrado em `src/handlers/` para `dist/`; ainda não haverá artefato até os handlers serem implementados.

## Estratégia de testes

Casos de uso recebem um repositório por injeção de dependência. Nos testes, uma implementação em memória ou mock satisfaz a interface, permitindo exercitar regras sem credenciais, rede, conta AWS ou tabela DynamoDB. Testes do adaptador DynamoDB, quando existirem, podem usar mocks do cliente; integração real com AWS é uma etapa separada e não é necessária para a suíte unitária.
