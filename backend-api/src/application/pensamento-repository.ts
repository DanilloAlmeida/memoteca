import type { NovoPensamento, Pensamento } from '../domain/pensamento.js';

export interface ParametrosListagemPensamentos {
  q?: string;
  favorito?: boolean;
}

/** Porta de persistência para desacoplar casos de uso de DynamoDB. */
export interface PensamentoRepository {
  listar(
    parametros?: ParametrosListagemPensamentos
  ): Promise<Pensamento[]>;
  buscarPorId(id: number): Promise<Pensamento | undefined>;
  criar(pensamento: NovoPensamento): Promise<Pensamento>;
  atualizar(pensamento: Pensamento): Promise<Pensamento | undefined>;
  excluir(id: number): Promise<boolean>;
}
