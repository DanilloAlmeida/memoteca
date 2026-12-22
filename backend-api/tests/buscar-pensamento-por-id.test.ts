import { describe, expect, it, vi } from 'vitest';
import { BuscarPensamentoPorId } from '../src/application/buscar-pensamento-por-id.js';
import type { PensamentoRepository } from '../src/application/pensamento-repository.js';
import type { Pensamento } from '../src/domain/pensamento.js';

const pensamento: Pensamento = {
  id: 32,
  conteudo: 'Uma ideia',
  autoria: 'Ana',
  modelo: 'modelo1',
  favorito: false,
};

function criarRepositorio(
  buscarPorId: (id: number) => Promise<Pensamento | undefined>,
): PensamentoRepository {
  return {
    listar: vi.fn(),
    buscarPorId: vi.fn(buscarPorId),
    criar: vi.fn(),
    atualizar: vi.fn(),
    excluir: vi.fn(),
  } as unknown as PensamentoRepository;
}

describe('BuscarPensamentoPorId', () => {
  it('retorna o pensamento quando encontrado', async () => {
    const repositorio = criarRepositorio(async () => pensamento);
    const casoDeUso = new BuscarPensamentoPorId(repositorio);

    await expect(casoDeUso.executar(32)).resolves.toEqual(pensamento);
  });

  it('retorna undefined quando o pensamento não é encontrado', async () => {
    const repositorio = criarRepositorio(async () => undefined);
    const casoDeUso = new BuscarPensamentoPorId(repositorio);

    await expect(casoDeUso.executar(404)).resolves.toBeUndefined();
  });

  it('consulta o repositório com o ID recebido', async () => {
    const repositorio = criarRepositorio(async () => pensamento);
    const casoDeUso = new BuscarPensamentoPorId(repositorio);

    await casoDeUso.executar(32);

    expect(repositorio.buscarPorId).toHaveBeenCalledOnce();
    expect(repositorio.buscarPorId).toHaveBeenCalledWith(32);
  });

  it('propaga erros do repositório', async () => {
    const falha = new Error('Falha ao buscar');
    const repositorio = criarRepositorio(async () => {
      throw falha;
    });
    const casoDeUso = new BuscarPensamentoPorId(repositorio);

    await expect(casoDeUso.executar(32)).rejects.toBe(falha);
  });
});
