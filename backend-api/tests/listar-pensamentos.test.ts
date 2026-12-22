import { describe, expect, it, vi } from 'vitest';
import { ListarPensamentos } from '../src/application/listar-pensamentos.js';
import type { ParametrosListagemPensamentos, PensamentoRepository } from '../src/application/pensamento-repository.js';
import type { Pensamento } from '../src/domain/pensamento.js';

function pensamento(id: number, favorito = false, conteudo = `Pensamento ${id}`): Pensamento {
  return { id, conteudo, autoria: `Autoria ${id}`, modelo: `modelo${id}`, favorito };
}

const registros: Pensamento[] = [
  pensamento(4),
  pensamento(12, true),
  pensamento(2),
  pensamento(10, true),
  pensamento(9, false, 'Angular em destaque'),
  pensamento(0, true, 'Registro técnico'),
  pensamento(7, true, 'Outra ideia Angular'),
  pensamento(3),
];

function criarRepositorio(
  listar: (parametros?: ParametrosListagemPensamentos) => Promise<Pensamento[]>,
): PensamentoRepository {
  return {
    listar: vi.fn(listar),
    buscarPorId: vi.fn(),
    criar: vi.fn(),
    atualizar: vi.fn(),
    excluir: vi.fn(),
  } as unknown as PensamentoRepository;
}

describe('ListarPensamentos', () => {
  it('ordena globalmente por ID numérico decrescente, incluindo 9 e 10', async () => {
    const repositorio = criarRepositorio(async () => registros);
    const casoDeUso = new ListarPensamentos(repositorio);

    await expect(casoDeUso.executar({ limit: 100 })).resolves.toEqual([
      registros[1], registros[3], registros[4], registros[6], registros[0], registros[7], registros[2],
    ]);
  });

  it('aplica a paginação padrão: página 1 com limite 6', async () => {
    const repositorio = criarRepositorio(async () => registros);
    const casoDeUso = new ListarPensamentos(repositorio);

    await expect(casoDeUso.executar()).resolves.toEqual([
      registros[1], registros[3], registros[4], registros[6], registros[0], registros[7],
    ]);
  });

  it('retorna páginas consecutivas sem repetir registros', async () => {
    const repositorio = criarRepositorio(async () => registros);
    const casoDeUso = new ListarPensamentos(repositorio);
    const pagina1 = await casoDeUso.executar({ page: 1, limit: 3 });
    const pagina2 = await casoDeUso.executar({ page: 2, limit: 3 });

    expect(pagina1.map(({ id }) => id)).toEqual([12, 10, 9]);
    expect(pagina2.map(({ id }) => id)).toEqual([7, 4, 3]);
    expect(pagina1.map(({ id }) => id).some((id) => pagina2.some((registro) => registro.id === id))).toBe(false);
  });

  it('retorna lista vazia quando a página solicitada não tem registros', async () => {
    const repositorio = criarRepositorio(async () => registros);
    const casoDeUso = new ListarPensamentos(repositorio);

    await expect(casoDeUso.executar({ page: 99, limit: 3 })).resolves.toEqual([]);
  });

  it('limita a página ao máximo de 100 registros', async () => {
    const muitosRegistros = Array.from({ length: 105 }, (_, indice) => pensamento(indice + 1));
    const repositorio = criarRepositorio(async () => muitosRegistros);
    const casoDeUso = new ListarPensamentos(repositorio);

    const resultado = await casoDeUso.executar({ limit: 500 });

    expect(resultado).toHaveLength(100);
    expect(resultado[0]?.id).toBe(105);
    expect(resultado[99]?.id).toBe(6);
  });

  it('exclui defensivamente o registro reservado de ID zero', async () => {
    const repositorio = criarRepositorio(async () => registros);
    const casoDeUso = new ListarPensamentos(repositorio);

    const resultado = await casoDeUso.executar({ limit: 100 });

    expect(resultado.some(({ id }) => id === 0)).toBe(false);
  });

  it('encaminha os filtros ao repositório sem incluir parâmetros de paginação', async () => {
    const repositorio = criarRepositorio(async () => registros);
    const casoDeUso = new ListarPensamentos(repositorio);

    await casoDeUso.executar({ q: 'Angular', favorito: true, page: 2, limit: 4 });

    expect(repositorio.listar).toHaveBeenCalledWith({ q: 'Angular', favorito: true });
  });

  it('combina os filtros enviados ao repositório e pagina os resultados filtrados', async () => {
    const filtrados = [pensamento(9, true, 'Angular'), pensamento(7, true, 'Angular outra')];
    const listar = vi.fn(async (parametros?: ParametrosListagemPensamentos) => {
      expect(parametros).toEqual({ q: 'Angular', favorito: true });
      return filtrados;
    });
    const repositorio = criarRepositorio(listar);
    const casoDeUso = new ListarPensamentos(repositorio);

    await expect(casoDeUso.executar({ q: 'Angular', favorito: true, limit: 1 })).resolves.toEqual([filtrados[0]]);
  });

  it('ordena e pagina sem alterar o array original retornado pelo repositório', async () => {
    const original = registros.map((registro) => ({ ...registro }));
    const repositorio = criarRepositorio(async () => registros);
    const casoDeUso = new ListarPensamentos(repositorio);

    await casoDeUso.executar({ page: 2, limit: 2 });

    expect(registros).toEqual(original);
  });

  it('propaga erros do repositório', async () => {
    const falha = new Error('Falha ao listar');
    const repositorio = criarRepositorio(async () => {
      throw falha;
    });
    const casoDeUso = new ListarPensamentos(repositorio);

    await expect(casoDeUso.executar()).rejects.toBe(falha);
  });
});
