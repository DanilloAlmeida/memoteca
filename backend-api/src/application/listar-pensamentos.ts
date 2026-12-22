import type {
  ParametrosListagemPensamentos,
  PensamentoRepository,
} from './pensamento-repository.js';
import type { Pensamento } from '../domain/pensamento.js';

export interface ParametrosListarPensamentos extends ParametrosListagemPensamentos {
  page?: number;
  limit?: number;
}

const PAGINA_PADRAO = 1;
const LIMITE_PADRAO = 6;
const LIMITE_MAXIMO = 100;

export class ListarPensamentos {
  constructor(private readonly repositorio: PensamentoRepository) {}

  async executar(parametros: ParametrosListarPensamentos = {}): Promise<Pensamento[]> {
    const { q, favorito, page = PAGINA_PADRAO, limit = LIMITE_PADRAO } = parametros;
    const filtros: ParametrosListagemPensamentos = {};

    if (q !== undefined) filtros.q = q;
    if (favorito !== undefined) filtros.favorito = favorito;

    const pensamentos = await this.repositorio.listar(filtros);
    const limitePagina = Math.min(limit, LIMITE_MAXIMO);
    const inicio = (page - 1) * limitePagina;

    return pensamentos
      .filter((pensamento) => pensamento.id !== 0)
      .sort((a, b) => b.id - a.id)
      .slice(inicio, inicio + limitePagina);
  }
}
