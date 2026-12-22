import type { PensamentoRepository } from './pensamento-repository.js';
import type { Pensamento } from '../domain/pensamento.js';

export class AtualizarPensamento {
  constructor(private readonly repositorio: PensamentoRepository) {}

  executar(pensamento: Pensamento): Promise<Pensamento | undefined> {
    return this.repositorio.atualizar(pensamento);
  }
}
