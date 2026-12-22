# Especificação técnica: DynamoDB e contrato da API Memoteca

## 1. Introdução e objetivos

Este documento consolida a especificação para uma futura implementação AWS. É documentação e análise: não implica que recursos AWS existam ou estejam implantados. O frontend atual é Angular 21; o backend local usa JSON Server 0.17.4 e `backend/db.json`.

Convenções deste documento:

- **Decisão Memoteca** identifica decisões aprovadas para este projeto.
- **Orientação AWS** identifica comportamento documentado pelo DynamoDB/Lambda.
- **Inferência/recomendação** identifica escolhas propostas para tornar a implementação segura e consistente.

## 2. Arquitetura AWS planejada

- Angular estático em bucket S3 privado, servido por CloudFront com Origin Access Control e HTTPS.
- API Gateway HTTP API como entrada HTTP.
- Lambda Node.js/TypeScript implementando o contrato REST.
- DynamoDB como persistência; SDK for JavaScript v3 no backend.
- GitHub Actions para CI/CD, com permissões de implantação separadas das permissões de execução da Lambda.

Esta especificação não cria recursos nem define detalhes de infraestrutura além dos necessários ao contrato e à tabela.

## 3. Modelo de dados DynamoDB

### Tabela `Memoteca`

**Decisão Memoteca:** chave de partição `id`, tipo Number, sem sort key e sem GSI na primeira versão. Itens de pensamento:

```json
{
  "id": 32,
  "conteudo": "Uma ideia para guardar",
  "autoria": "Ana",
  "modelo": "modelo1",
  "favorito": false
}
```

`id` é obrigatório nos itens persistidos. `conteudo`, `autoria`, `modelo` são String; `favorito` é Boolean. Validar presença e tipo antes da escrita. O contrato TypeScript atual marca `id` opcional porque o formulário de criação não o envia; a API gera o ID.

O item técnico reservado é:

```json
{"id": 0, "ultimoId": 31}
```

Todo endpoint de pensamentos deve excluir `id=0` das respostas. O item não é um pensamento e não deve ser editável/excluível pela API pública.

**Decisão Memoteca:** preservar os 25 registros e os IDs numéricos atuais, sem UUID. Os IDs atuais vão de 2 a 31, com lacunas; o maior é 31.

## 4. Estratégia de geração de IDs

**Fluxo recomendado:**

1. Validar os campos da requisição; rejeitar `id` fornecido no POST para que o cliente não escolha identificadores.
2. Executar `UpdateItem` no item `id=0`, usando `ADD ultimoId :um`, `ReturnValues: UPDATED_NEW` (ou `ALL_NEW` se o item inteiro for necessário).
3. Usar o valor retornado como novo `id`; com inicialização em 31, a primeira criação recebe 32.
4. Executar `PutItem` do pensamento com condição `attribute_not_exists(id)`.
5. Responder com o item persistido.

**Orientação AWS:** `ADD` sobre Number realiza incremento atômico; `ReturnValues` retorna atributos pós-atualização de forma fortemente consistente, sem unidades de leitura adicionais. Ver [UpdateItem API](https://docs.aws.amazon.com/amazondynamodb/latest/APIReference/API_UpdateItem.html) e [expressões de atualização](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Expressions.UpdateExpressions.html).

**Tratamento de falhas:** contador incrementado sem gravação posterior deixa lacuna. Isso é aceito; IDs consumidos não são reutilizados. Se o incremento falhar, não gravar pensamento. Se o Put falhar, manter o contador avançado e reportar erro. Um timeout com resultado ambíguo pode consumir número adicional em retry; isso não causa colisão, mas não oferece idempotência de POST.

A condição do Put impede sobrescrita de registro existente. Inclusões concorrentes recebem incrementos distintos. A condição não substitui a validação da inicialização do contador: antes de atender tráfego, criar o item de controle condicionalmente (`attribute_not_exists(id)`) e confirmar que a tabela não contém `id=0` de negócio. Não executar inicialização junto a tráfego de criação.

## 5. Contrato completo da API

Base path: `/pensamentos`. Os exemplos omitem domínio de API Gateway. O frontend atual fixa `http://localhost:3000/pensamentos`; produção deverá configurar a origem sem mudar os caminhos.

### `GET /pensamentos`

Parâmetros:

| Parâmetro | Tipo | Regra |
|---|---|---|
| `_page` | inteiro positivo | Número de página; padrão `1`. |
| `_limit` | inteiro positivo | Quantidade por página; padrão `6`, máximo `100`. |
| `q` | string | Opcional; aplica `trim()` e pesquisa em `conteudo`, `autoria` e `modelo`, sem distinção entre maiúsculas e minúsculas. Após `trim()`, termos com menos de 3 caracteres são ignorados. Ausente ou vazio após `trim()` também significa sem filtro textual. |
| `favorito` | boolean textual | Aceita exclusivamente `true` ou `false`; `true` filtra favoritos e ausente/`false` não filtra. |

Combinações permitidas: qualquer combinação de paginação, `q` e `favorito=true`.
Parâmetros inválidos e parâmetros de consulta repetidos resultam em `400 Bad Request`. Uma pesquisa curta é válida e apenas não aplica filtro textual.

Exemplo:

```http
GET /pensamentos?_page=1&_limit=6&q=Angular&favorito=true
```

Resposta `200 OK`, array JSON compatível com o serviço atual:

```json
[{"id":32,"conteudo":"Angular salva","autoria":"Ana","modelo":"modelo1","favorito":true}]
```

Não há decisão de expor `X-Total-Count`: o frontend atual não lê cabeçalhos e termina quando recebe uma página vazia. A implementação poderá expor esse cabeçalho como extensão sem dependência do cliente, mas não é requisito do contrato atual.

### `GET /pensamentos/{id}`

`id` deve ser inteiro positivo; `0` é reservado. Resposta `200 OK` com um objeto `Pensamento`. ID inválido: `400`; ID válido inexistente: `404`.

### `POST /pensamentos`

Corpo, sem `id`:

```http
POST /pensamentos
Content-Type: application/json
```

```json
{"conteudo":"Uma ideia","autoria":"Ana","modelo":"modelo1","favorito":false}
```

Sucesso: `201 Created`, corpo com o registro e ID atribuído. `id` enviado pelo cliente deve ser rejeitado (`400`) ou ignorado conforme decisão de implementação; recomendação: rejeitar para evitar ambiguidade.

### `PUT /pensamentos/{id}`

Atualização completa, compatível com `HttpClient.put` atual:

```http
PUT /pensamentos/32
Content-Type: application/json
```

```json
{"id":32,"conteudo":"Texto atualizado","autoria":"Ana","modelo":"modelo2","favorito":true}
```

Sucesso: `200 OK`, objeto atualizado. `id` no corpo, se fornecido, deve ser igual ao caminho; divergência retorna `400`. ID inexistente retorna `404`. Recomenda-se `ConditionExpression` que exija existência do item e proteja contra atualização acidental via upsert.

### `DELETE /pensamentos/{id}`

Sucesso: `204 No Content`; ID inexistente: `404` (decisão recomendada para distinguir erro). ID `0` é proibido. O frontend atual ignora o corpo de sucesso, então 204 preserva compatibilidade.

### Códigos comuns

| Status | Uso proposto |
|---|---|
| `200` | GET e PUT bem-sucedidos |
| `201` | POST criado |
| `204` | DELETE concluído |
| `400` | JSON/parâmetro inválido, ID inválido, campos inválidos ou ID divergente |
| `404` | Pensamento inexistente |
| `500` | Falha inesperada do backend, sem detalhes internos |
| `503` | Falha temporária/dependência indisponível, se mapeada pela aplicação |

Formato de erro recomendado: `{"error":{"code":"NOT_FOUND","message":"Pensamento não encontrado"}}`. O tratamento de erro atual do frontend é ausente; status não sucesso gera erro no `HttpClient`, mas componentes não registram callback de erro. O contrato pode padronizar respostas sem exigir que o cliente atual as leia.

## 6. Estratégia de pesquisa

**Decisão Memoteca:** `q` pesquisa `conteudo`, `autoria` e `modelo`, sem distinção entre maiúsculas e minúsculas, após `trim()` nas extremidades. O filtro textual é ignorado quando `q` está ausente, vazio após `trim()` ou tem menos de 3 caracteres após `trim()`; nesses casos a listagem continua normalmente, sem erro HTTP 400. A busca pode ser combinada com `favorito=true`. A primeira versão usa `Scan` com filtros, sem GSI/OpenSearch.

**Compatibilidade identificada:** `PensamentoService` só envia `q` quando `filtro.trim().length > 2`, mas envia o valor original (`filtro`) sem trim. Logo, o backend normalmente recebe pelo menos 3 caracteres úteis do ponto de vista do cliente, embora espaços incluídos no valor original possam alterar a correspondência.

Filtro combinado: aplicar lógica equivalente a `(contains(conteudo,q) OR contains(autoria,q) OR contains(modelo,q)) AND (favorito=true se solicitado)`. A comparação textual ignora diferenças entre maiúsculas e minúsculas. O filtro DynamoDB é aplicado depois da leitura; não reduz itens examinados nem capacidade consumida. O Scan poderá devolver zero matches em uma página interna e ainda haver `LastEvaluatedKey`.

## 7. Estratégia de paginação e ordenação

**Decisão Memoteca:** manter `_page` e `_limit`, com padrão `_page=1` e `_limit=6`, e limitar `_limit` a 100. Ordenar numericamente por ID decrescente, mais recente primeiro, antes de dividir páginas.

**Restrição AWS:** `Scan` não oferece ordenação global e sua paginação usa `LastEvaluatedKey`; cada chamada avalia até o limite ou 1 MB e depois aplica filtro. `Scan` sequencial não garante ordem global. Ver [Scan](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Scan.html) e [paginação](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Query.Pagination.html).

Para garantir a ordenação global e a semântica numérica das páginas sob o modelo aprovado, o repositório aplica os filtros e deve consumir todos os itens relevantes de todas as páginas internas do Scan, seguindo `LastEvaluatedKey` até o fim. O caso de uso `ListarPensamentos` exclui defensivamente `id=0`, ordena globalmente por `id` numérico decrescente e só então seleciona o intervalo da página. A fronteira HTTP valida e converte os parâmetros de consulta para a aplicação; não deve transferir regras de protocolo para o caso de uso. Não é correto ordenar apenas cada resposta de Scan e concatená-las como se isso fosse uma ordenação global. Se houver mais dados que caibam com segurança em memória/tempo da Lambda, esta abordagem deixa de ser adequada; não há paginação numerada eficiente sem leitura/reordenação global ou mudança de modelo/contrato.

Limitações: custo e latência crescem com todos os itens examinados em cada requisição, e consultas de páginas posteriores repetem trabalho. Leituras eventualmente consistentes podem refletir estados diferentes durante um Scan; ordenação determinística não torna a leitura uma fotografia transacional. Para apenas 25 itens, a estratégia é simples; crescimento deve ser monitorado.

**Evolução:** se volume ou latência justificar, discutir índice/modelo de consulta com chave de ordenação e paginação por cursor. Isso pode exigir alteração do contrato do frontend; não está aprovado nesta especificação inicial.

## 8. Operações CRUD

- **Criar:** validar; incrementar contador; obter ID; Put condicional `attribute_not_exists(id)`; responder 201. Não reutilizar ID em falha.
- **Ler:** GetItem pela chave numérica; bloquear `id=0`; inexistente => 404.
- **Editar:** validar corpo; garantir ID do corpo igual ao path; `UpdateItem` com condição de existência (`attribute_exists(id)` e, idealmente, tipo/atributos de pensamento) ou estratégia condicional equivalente. Nunca permitir que update crie item ausente.
- **Excluir:** bloquear ID 0; verificar existência/usar condição `attribute_exists(id)` para não reportar exclusão de item ausente como sucesso, conforme semântica 404 aprovada aqui.
- **Favorito:** não existe endpoint separado no contrato atual. O frontend altera `favorito` localmente e chama `PUT` com o pensamento completo; backend trata como atualização normal. Não implementar toggle server-side no PUT, pois uma repetição de requisição inverteria o estado novamente.

O cliente atual altera o objeto local antes da confirmação da chamada de favorito e não reverte em erro. Isso é comportamento do frontend atual, não requisito de persistência; uma futura melhoria de interface deve ser tratada separadamente.

## 9. Segurança e permissões IAM

Role de execução da Lambda, restrita ao ARN da tabela `Memoteca`:

- `dynamodb:GetItem`: leitura direta por ID.
- `dynamodb:PutItem`: criação de pensamentos e, se executada pela Lambda, eventual item de controle inicializado com condição.
- `dynamodb:UpdateItem`: contador e edição.
- `dynamodb:DeleteItem`: exclusão.
- `dynamodb:Scan`: listagem/pesquisa/favoritos no desenho inicial.

Não conceder `dynamodb:*`, permissões em todas as tabelas, nem ações administrativas de criação/alteração de tabela à role de runtime. A role de CI/CD/deploy é separada, contém apenas permissões de implantação necessárias e não deve ser reutilizada como role da Lambda. Para GSI futuro, restringir acesso ao ARN de índice apropriado quando a operação exigir.

**Orientação AWS:** IAM permite autorizar por ações e recursos; adotar menor privilégio e revisar também políticas de confiança da role. Não foram criadas políticas nem roles nesta análise.

## 10. Estratégia de migração

1. Fazer cópia controlada de `backend/db.json` como fonte de migração.
2. Validar JSON, coleção, campos obrigatórios e tipos; rejeitar campos inválidos antes de escrever.
3. Verificar 25 registros, IDs numéricos únicos e positivos, incluindo maior ID 31; manter lacunas e valores exatamente.
4. Confirmar que nenhum dado de pensamento usa `id=0`.
5. Importar cada pensamento com o ID existente, sem passar pela geração de novos IDs.
6. Inicializar o item contador em `{ "id": 0, "ultimoId": 31 }` de forma condicional e fora do caminho de tráfego.
7. Comparar no destino contagem, conjunto de IDs e todos os campos com a fonte; validar exclusão do item contador nas respostas de API.
8. Fazer ensaio de leitura e CRUD em ambiente controlado antes de eventual corte. Este documento não executa migração.

## 11. Riscos, limitações e evolução futura

- Scan + filtros é adequado apenas como decisão inicial de simplicidade; custo depende do total de dados lidos, não do número de matches.
- Busca substring não é full-text search e pode não escalar nem reproduzir exatamente JSON Server.
- Ordenação global exige leitura completa e ordenação fora do DynamoDB no modelo sem sort key/GSI.
- Páginas numeradas repetem leituras; cursores são mais naturais para DynamoDB, mas alteram o cliente.
- Consistência eventual e mudanças concorrentes podem causar duplicações/omissões entre chamadas de página.
- O contador central é um ponto de escrita serializado; para esta aplicação, a complexidade adicional de outra estratégia não se justifica sem evidência de volume alto.
- APIs HTTP devem validar entradas, limitar `_limit`, não expor detalhes internos e configurar CORS para as origens necessárias. Autenticação não foi especificada e permanece decisão arquitetural pendente.
- Não há estimativa monetária: faltam região, modo de capacidade, tamanho médio dos itens, tráfego e padrão de uso.

## 12. Decisões aprovadas

- Tabela `Memoteca`, chave `id` Number.
- Manter os cinco campos atuais e os IDs numéricos dos 25 registros.
- Sem UUID e sem GSI na primeira versão.
- Item de controle `id=0`, contador inicial 31, primeiro ID 32.
- Incremento atômico `ADD`; aceitar lacunas e não reutilizar IDs consumidos.
- `PutItem` de criação com `attribute_not_exists(id)`.
- `Scan` com filtros para pesquisa/favoritos na primeira versão, sem OpenSearch.
- Busca em `conteudo`, `autoria` e `modelo`, insensível a maiúsculas/minúsculas, com `trim()` de `q`; ignorar o filtro textual para termo ausente, vazio ou menor que 3 caracteres após `trim()`.
- Parâmetros inválidos e parâmetros de consulta repetidos retornam HTTP 400; `favorito` aceita exclusivamente `true` e `false`.
- Preservar `_page` e `_limit`, com padrões 1 e 6 e máximo de 100 para `_limit`.
- O repositório aplica filtros e consome todos os cursores do Scan; `ListarPensamentos` exclui `id=0`, ordena globalmente por ID numérico decrescente e pagina em seguida.
- Preservar caminhos e métodos HTTP do frontend.

## 13. Decisões pendentes

- Limites máximos dos campos de pensamento e eventuais restrições adicionais de tamanho.
- Política de `id` no POST se o cliente o enviar; recomendação: 400.
- Formato/códigos de erros e confirmação de 404 em exclusão inexistente.
- Se `X-Total-Count` será exposto como compatibilidade adicional.
- Estratégia de autenticação/autorização da API.
- Limites de volume/latência que acionam revisão do Scan e eventual mudança de modelo ou cursor.
- Uso de leitura forte versus eventual nas operações de leitura por ID/listagem; não é necessário forçar leitura forte para todos os casos sem requisito definido.

## 14. Critérios de aceitação para implementação futura

- Todos os 25 itens são importados com IDs e valores preservados; contador fica em 31 antes do tráfego.
- Criações simultâneas não geram IDs duplicados; primeira criação após inicialização recebe 32; falhas podem deixar lacunas sem reutilização.
- Criação não sobrescreve item existente; edição não cria item inexistente; ID 0 nunca é exposto, atualizado ou excluído pela API pública.
- Rotas e métodos listados permanecem compatíveis com `PensamentoService`; `GET /pensamentos` devolve array JSON.
- Pesquisa cobre os três campos e combina corretamente com `favorito=true` segundo a semântica aprovada.
- Paginação interna consome todos os cursores antes da ordenação global e do recorte da página; página vazia interna com `LastEvaluatedKey` não encerra a busca.
- Ordenação é global por ID numérico decrescente antes do recorte da página, não apenas por segmento de Scan.
- Entradas inválidas e IDs inexistentes têm respostas HTTP documentadas; erros não expõem stack traces ou detalhes internos.
- IAM de runtime usa apenas as ações e ARNs necessários; permissões de deploy são separadas.
- Métricas e logs permitem acompanhar duração, falhas e consumo das operações de leitura; nenhum custo monetário é assumido sem dados de tráfego.
