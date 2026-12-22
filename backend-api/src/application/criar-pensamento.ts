import type { PensamentoRepository } from './pensamento-repository.js';
import type { NovoPensamento, Pensamento } from '../domain/pensamento.js';

export class ErroValidacao extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ErroValidacao';
  }
}

/** Caso de uso para validar e solicitar a criação de um pensamento. */
export class CriarPensamento {
  constructor(private readonly repositorio: PensamentoRepository) {}

  async executar(entrada: NovoPensamento): Promise<Pensamento> {
    if (!/\S/.test(entrada.conteudo)) {
      throw new ErroValidacao('O conteúdo deve conter ao menos um caractere não branco.');
    }

    if (entrada.autoria.length < 3) {
      throw new ErroValidacao('A autoria deve conter ao menos 3 caracteres.');
    }

    return this.repositorio.criar(entrada);
  }
}
