export class ParametroInvalidoError extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ParametroInvalidoError';
  }
}

export function validarParametrosUnicos(
  queryString: string,
  nomes: string[],
): void {
  const parametros = new URLSearchParams(queryString);

  for (const nome of nomes) {
    if (parametros.getAll(nome).length > 1) {
      throw new ParametroInvalidoError(
        `O parâmetro ${nome} não pode ser informado mais de uma vez.`,
      );
    }
  }
}

export function lerInteiroPositivo(
  valor: string | undefined,
  nome: string,
  valorPadrao: number,
  valorMaximo?: number,
): number {
  if (valor === undefined) {
    return valorPadrao;
  }

  if (!/^[1-9]\d*$/.test(valor)) {
    throw new ParametroInvalidoError(
      `O parâmetro ${nome} deve ser um inteiro positivo.`,
    );
  }

  const numero = Number(valor);

  if (!Number.isSafeInteger(numero)) {
    throw new ParametroInvalidoError(
      `O parâmetro ${nome} possui um valor inválido.`,
    );
  }

  if (valorMaximo !== undefined && numero > valorMaximo) {
    throw new ParametroInvalidoError(
      `O parâmetro ${nome} não pode ser maior que ${valorMaximo}.`,
    );
  }

  return numero;
}
