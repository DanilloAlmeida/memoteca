import { describe, expect, it, vi } from 'vitest';
import type { PensamentoRepository } from '../src/application/pensamento-repository.js';
import { CriarPensamento, ErroValidacao } from '../src/application/criar-pensamento.js';
import type { NovoPensamento, Pensamento } from '../src/domain/pensamento.js';

const novoPensamento: NovoPensamento = {
  conteudo: 'Uma ideia para guardar',
  autoria: 'Ana',
  modelo: 'modelo1',
  favorito: false,
};

function criarRepositorio(
  criar: (entrada: NovoPensamento) => Promise<Pensamento> = async (entrada) => ({ id: 32, ...entrada }),
): PensamentoRepository {
  return {
    listar: vi.fn(),
    buscarPorId: vi.fn(),
    criar: vi.fn(criar),
    atualizar: vi.fn(),
    excluir: vi.fn(),
  } as unknown as PensamentoRepository;
}

describe('CriarPensamento', () => {
  it('envia os campos sem ID ao repositório e retorna o pensamento persistido', async () => {
    const persistido: Pensamento = { id: 32, ...novoPensamento };
    const repositorio = criarRepositorio(async () => persistido);
    const casoDeUso = new CriarPensamento(repositorio);

    await expect(casoDeUso.executar(novoPensamento)).resolves.toEqual(persistido);
    expect(repositorio.criar).toHaveBeenCalledOnce();
    expect(repositorio.criar).toHaveBeenCalledWith(novoPensamento);
    expect(repositorio.criar).not.toHaveBeenCalledWith(expect.objectContaining({ id: expect.anything() }));
  });

  it.each(['', '   ', '\n\t'])('rejeita conteúdo vazio ou só com espaços (%j)', async (conteudo) => {
    const repositorio = criarRepositorio();
    const casoDeUso = new CriarPensamento(repositorio);

    await expect(casoDeUso.executar({ ...novoPensamento, conteudo })).rejects.toBeInstanceOf(ErroValidacao);
    expect(repositorio.criar).not.toHaveBeenCalled();
  });

  it.each(['  ideia', 'ideia  ', '  ideia  '])('aceita conteúdo com espaços ao redor (%j)', async (conteudo) => {
    const repositorio = criarRepositorio();
    const casoDeUso = new CriarPensamento(repositorio);

    await expect(casoDeUso.executar({ ...novoPensamento, conteudo })).resolves.toEqual({
      id: 32,
      ...novoPensamento,
      conteudo,
    });
    expect(repositorio.criar).toHaveBeenCalledWith({ ...novoPensamento, conteudo });
  });

  it.each(['', 'A', 'Ab'])('rejeita autoria vazia ou menor que 3 caracteres (%j)', async (autoria) => {
    const repositorio = criarRepositorio();
    const casoDeUso = new CriarPensamento(repositorio);

    await expect(casoDeUso.executar({ ...novoPensamento, autoria })).rejects.toBeInstanceOf(ErroValidacao);
    expect(repositorio.criar).not.toHaveBeenCalled();
  });

  it('aceita autoria com exatamente 3 caracteres', async () => {
    const repositorio = criarRepositorio();
    const casoDeUso = new CriarPensamento(repositorio);

    await expect(casoDeUso.executar({ ...novoPensamento, autoria: 'Ana' })).resolves.toEqual({
      id: 32,
      ...novoPensamento,
    });
    expect(repositorio.criar).toHaveBeenCalledWith({ ...novoPensamento, autoria: 'Ana' });
  });

  it('aceita autoria composta por espaços quando tem ao menos 3 caracteres', async () => {
    const repositorio = criarRepositorio();
    const casoDeUso = new CriarPensamento(repositorio);
    const entrada = { ...novoPensamento, autoria: '   ' };

    await expect(casoDeUso.executar(entrada)).resolves.toEqual({ id: 32, ...entrada });
    expect(repositorio.criar).toHaveBeenCalledWith(entrada);
  });

  it('não restringe modelo ou favorito além dos tipos de entrada', async () => {
    const repositorio = criarRepositorio();
    const casoDeUso = new CriarPensamento(repositorio);
    const entrada = { ...novoPensamento, modelo: 'modelo-personalizado', favorito: true };

    await expect(casoDeUso.executar(entrada)).resolves.toEqual({ id: 32, ...entrada });
    expect(repositorio.criar).toHaveBeenCalledWith(entrada);
  });

  it('propaga falhas do repositório sem convertê-las em erro de validação', async () => {
    const falha = new Error('Falha de persistência');
    const repositorio = criarRepositorio(async () => {
      throw falha;
    });
    const casoDeUso = new CriarPensamento(repositorio);

    await expect(casoDeUso.executar(novoPensamento)).rejects.toBe(falha);
    expect(repositorio.criar).toHaveBeenCalledWith(novoPensamento);
  });
});
