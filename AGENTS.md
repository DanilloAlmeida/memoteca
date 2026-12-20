# Memoteca - Project Instructions

## Project principles

- Preserve the existing project structure and API contracts whenever possible.
- Prefer minimal, incremental changes over unnecessary refactoring.
- Preserve numeric IDs when implementing the DynamoDB backend.
- Maintain compatibility with the existing Angular frontend.
- Explain architectural changes and their impact before implementing them.
- Do not create, modify, or delete AWS resources without explicit user approval.
- Consider AWS costs, security, and least-privilege permissions in every infrastructure decision.

## Planned architecture

- Frontend: Angular hosted on private Amazon S3, distributed through CloudFront with Origin Access Control and HTTPS.
- Backend: AWS Lambda using Node.js and TypeScript.
- API: Amazon API Gateway HTTP API.
- Database: Amazon DynamoDB.
- SDK: AWS SDK for JavaScript v3.
- CI/CD: GitHub Actions.

The planned architecture is a target design, not evidence that AWS resources have already been deployed.

<!-- BEGIN AWS Agent Toolkit rules -->
# AWS Guidance

- Where these AWS rules conflict with the project's own instructions, the project's instructions take precedence.
- Prefer the AWS MCP Server for AWS interactions - it provides sandboxed execution, observability, and audit logging. If unavailable, use the AWS CLI directly.
- For any AWS task or question - building, configuring, migrating, debugging, or operating a service, writing SDK code, authoring CDK/CloudFormation, or answering how a service works - first call `aws___search_documentation` with topic `agent_skills` and load the matching skill with `aws___retrieve_skill`.
- When uncertain about specific AWS details (API parameters, permissions, limits, error codes), verify against documentation rather than guessing. State uncertainty explicitly if you cannot confirm.
- Before reporting a count, a total, or that something does not exist, read every page of the results and search every Region and scope where it could be. If you could not, say the result is partial and name what you checked.
- To say what a system currently does, read what the runtime uses: the completed deployment, the alias or version that is invoked, the template the stack is running. A newer stored version, a draft, or a description field is not evidence of live behavior.
- Present a cause as confirmed only if data, configuration, or logs you read show it. Label anything else as unverified, and say what you would check next.
- Before you interpret the records that show a failure, read one of them whole, with every field. Don't truncate messages or select fields in your own code until you have.
- When an error says a value was undefined, null, empty, or missing, find the input, query result, or item that supplied that value.
- When a field in a record you read explains the result, name the field and its exact value in the answer, and say which record it came from.
- When the user asks a specific question or names a suspected cause, confirm or rule out each cause they raised.
- When creating infrastructure, prefer infrastructure-as-code (AWS CDK or CloudFormation) over direct CLI commands.
- When working with infrastructure, follow AWS Well-Architected Framework principles.
- Do not use em dashes in AWS resource names or descriptions.

## Before you conclude

- Before deciding the AWS account can't hold what the request asks for, look at the places it could live, such as S3 buckets, databases, and log groups.
- Don't conclude that records are missing from metadata or from one query that failed or came back empty. Read the records another way, across the full time range, before reporting them absent.
- A tool's own error is evidence. If a call the answer depends on fails with expired or missing credentials or AccessDenied, report that error and what it blocks.
- Retry throttling with backoff before reporting it.

## Secret Safety

- MUST load the `aws-secrets-manager` skill first for any secret, credential, API key, token, or password task.
- MUST NOT call `secretsmanager get-secret-value` or `batch-get-secret-value`, and MUST NOT hit the Secrets Manager Agent daemon directly.
- MUST use `{{resolve:secretsmanager:secret-id:SecretString:json-key}}` with `asm-exec` so the secret resolves at runtime without entering context.
<!-- END AWS Agent Toolkit rules -->
