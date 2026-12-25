const NOME_VARIAVEL_TABELA = 'MEMOTECA_TABLE_NAME';

export function obterNomeTabela(): string {
  const nomeTabela = process.env[NOME_VARIAVEL_TABELA];
  const nomeNormalizado = nomeTabela?.trim();

  if (!nomeNormalizado) {
    throw new Error(
      `Configuração inválida: a variável de ambiente ${NOME_VARIAVEL_TABELA} deve conter o nome da tabela.`,
    );
  }

  return nomeNormalizado;
}
