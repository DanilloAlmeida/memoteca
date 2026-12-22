import type { PensamentoRepository } from './pensamento-repository.js';

export class ExcluirPensamento {
  constructor(private readonly repositorio: PensamentoRepository) {}

  executar(id: number): Promise<boolean> {
    return this.repositorio.excluir(id);
  }
}
