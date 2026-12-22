import { describe, expect, it, vi } from 'vitest';
import { AtualizarPensamento } from '../src/application/atualizar-pensamento.js';
import type { PensamentoRepository } from '../src/application/pensamento-repository.js';
import type { Pensamento } from '../src/domain/pensamento.js';

const pensamento: Pensamento = {
  id: 32,
  conteudo: 'Conteúdo atualizado',
  autoria: 'Ana',
  modelo: 'modelo2',
  favorito: true,
};

function criarRepositorio(
  atualizar: (pensamento: Pensamento) => Promise<Pensamento | undefined>,
): PensamentoRepository {
  return {
    listar: vi.fn(),
    buscarPorId: vi.fn(),
    criar: vi.fn(),
    atualizar: vi.fn(atualizar),
    excluir: vi.fn(),
  } as unknown as PensamentoRepository;
}

describe('AtualizarPensamento', () => {
  it('retorna o pensamento atualizado quando o registro existe', async () => {
    const repositorio = criarRepositorio(async (entrada) => entrada);
    const casoDeUso = new AtualizarPensamento(repositorio);

    await expect(casoDeUso.executar(pensamento)).resolves.toEqual(pensamento);
  });

  it('envia o objeto completo ao repositório e preserva seu ID numérico', async () => {
    const repositorio = criarRepositorio(async (entrada) => entrada);
    const casoDeUso = new AtualizarPensamento(repositorio);

    await casoDeUso.executar(pensamento);

    expect(repositorio.atualizar).toHaveBeenCalledOnce();
    expect(repositorio.atualizar).toHaveBeenCalledWith(pensamento);
    expect(pensamento.id).toBe(32);
    expect(typeof pensamento.id).toBe('number');
  });

  it('retorna undefined quando o registro não existe', async () => {
    const repositorio = criarRepositorio(async () => undefined);
    const casoDeUso = new AtualizarPensamento(repositorio);

    await expect(casoDeUso.executar(pensamento)).resolves.toBeUndefined();
  });

  it('propaga falhas do repositório', async () => {
    const falha = new Error('Falha ao atualizar');
    const repositorio = criarRepositorio(async () => {
      throw falha;
    });
    const casoDeUso = new AtualizarPensamento(repositorio);

    await expect(casoDeUso.executar(pensamento)).rejects.toBe(falha);
  });

  it('não chama o método de criação durante a atualização', async () => {
    const repositorio = criarRepositorio(async (entrada) => entrada);
    const casoDeUso = new AtualizarPensamento(repositorio);

    await casoDeUso.executar(pensamento);

    expect(repositorio.criar).not.toHaveBeenCalled();
    expect(repositorio.atualizar).toHaveBeenCalledWith(pensamento);
  });
});
