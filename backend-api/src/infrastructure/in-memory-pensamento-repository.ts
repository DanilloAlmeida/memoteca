import type {
  ParametrosListagemPensamentos,
  PensamentoRepository,
} from '../application/pensamento-repository.js';
import type { NovoPensamento, Pensamento } from '../domain/pensamento.js';

/** Adaptador simples para desenvolvimento e testes, sem dependências externas. */
export class InMemoryPensamentoRepository implements PensamentoRepository {
  private pensamentos: Pensamento[];
  private proximoId: number;

  constructor(pensamentosIniciais: Pensamento[] = []) {
    this.pensamentos = pensamentosIniciais.map((pensamento) => ({ ...pensamento }));
    this.proximoId = Math.max(0, ...this.pensamentos.map(({ id }) => id)) + 1;
  }

  async listar(parametros?: ParametrosListagemPensamentos): Promise<Pensamento[]> {
    const termo = parametros?.q?.trim();
    const filtroTextual = termo && termo.length >= 3 ? termo.toLowerCase() : undefined;

    return this.pensamentos
      .filter((pensamento) => pensamento.id !== 0)
      .filter((pensamento) => parametros?.favorito !== true || pensamento.favorito)
      .filter((pensamento) => {
        if (!filtroTextual) return true;

        return [pensamento.conteudo, pensamento.autoria, pensamento.modelo].some((campo) =>
          campo.toLowerCase().includes(filtroTextual),
        );
      })
      .map((pensamento) => ({ ...pensamento }));
  }

  async buscarPorId(id: number): Promise<Pensamento | undefined> {
    const pensamento = this.pensamentos.find((item) => item.id === id);
    return pensamento ? { ...pensamento } : undefined;
  }

  async criar(pensamento: NovoPensamento): Promise<Pensamento> {
    const criado: Pensamento = { ...pensamento, id: this.proximoId };
    this.proximoId += 1;
    this.pensamentos.push(criado);
    return { ...criado };
  }

  async atualizar(pensamento: Pensamento): Promise<Pensamento | undefined> {
    const indice = this.pensamentos.findIndex(({ id }) => id === pensamento.id);
    if (indice < 0) return undefined;

    const atualizado = { ...pensamento };
    this.pensamentos[indice] = atualizado;
    return { ...atualizado };
  }

  async excluir(id: number): Promise<boolean> {
    const indice = this.pensamentos.findIndex((pensamento) => pensamento.id === id);
    if (indice < 0) return false;

    this.pensamentos.splice(indice, 1);
    return true;
  }
}
