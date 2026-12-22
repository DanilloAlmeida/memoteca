import { describe, expect, it, vi } from 'vitest';
import { ExcluirPensamento } from '../src/application/excluir-pensamento.js';
import type { PensamentoRepository } from '../src/application/pensamento-repository.js';

function criarRepositorio(excluir: (id: number) => Promise<boolean>): PensamentoRepository {
  return {
    listar: vi.fn(),
    buscarPorId: vi.fn(),
    criar: vi.fn(),
    atualizar: vi.fn(),
    excluir: vi.fn(excluir),
  } as unknown as PensamentoRepository;
}

describe('ExcluirPensamento', () => {
  it('retorna true quando o pensamento existente é excluído', async () => {
    const repositorio = criarRepositorio(async () => true);
    const casoDeUso = new ExcluirPensamento(repositorio);

    await expect(casoDeUso.executar(32)).resolves.toBe(true);
  });

  it('envia o ID recebido ao repositório', async () => {
    const repositorio = criarRepositorio(async () => true);
    const casoDeUso = new ExcluirPensamento(repositorio);

    await casoDeUso.executar(32);

    expect(repositorio.excluir).toHaveBeenCalledOnce();
    expect(repositorio.excluir).toHaveBeenCalledWith(32);
  });

  it('retorna false quando o pensamento não existe', async () => {
    const repositorio = criarRepositorio(async () => false);
    const casoDeUso = new ExcluirPensamento(repositorio);

    await expect(casoDeUso.executar(404)).resolves.toBe(false);
  });

  it('propaga falhas do repositório', async () => {
    const falha = new Error('Falha ao excluir');
    const repositorio = criarRepositorio(async () => {
      throw falha;
    });
    const casoDeUso = new ExcluirPensamento(repositorio);

    await expect(casoDeUso.executar(32)).rejects.toBe(falha);
  });

  it('não chama métodos de criação ou atualização durante a exclusão', async () => {
    const repositorio = criarRepositorio(async () => true);
    const casoDeUso = new ExcluirPensamento(repositorio);

    await casoDeUso.executar(32);

    expect(repositorio.criar).not.toHaveBeenCalled();
    expect(repositorio.atualizar).not.toHaveBeenCalled();
  });
});
