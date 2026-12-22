import type { PensamentoRepository } from './pensamento-repository.js';
import type { Pensamento } from '../domain/pensamento.js';

export class BuscarPensamentoPorId {
  constructor(private readonly repositorio: PensamentoRepository) {}

  executar(id: number): Promise<Pensamento | undefined> {
    return this.repositorio.buscarPorId(id);
  }
}
