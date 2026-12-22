import { describe, expect, it } from 'vitest';
import { InMemoryPensamentoRepository } from '../src/infrastructure/in-memory-pensamento-repository.js';
import type { NovoPensamento, Pensamento } from '../src/domain/pensamento.js';

const primeiro: NovoPensamento = {
  conteudo: 'Uma ideia',
  autoria: 'Ana',
  modelo: 'modelo2',
  favorito: true,
};

const existente: Pensamento = {
  id: 7,
  conteudo: 'Registro existente',
  autoria: 'Bia',
  modelo: 'modelo3',
  favorito: false,
};

const pensamentosParaListagem: Pensamento[] = [
  {
    id: 11,
    conteudo: 'Angular salva ideias',
    autoria: 'Ana Beatriz',
    modelo: 'modelo-azul',
    favorito: true,
  },
  {
    id: 12,
    conteudo: 'Outra ideia sobre código',
    autoria: 'Bruno',
    modelo: 'modelo-verde',
    favorito: false,
  },
  {
    id: 0,
    conteudo: 'Registro técnico',
    autoria: 'Sistema',
    modelo: 'contador',
    favorito: true,
  },
];

describe('InMemoryPensamentoRepository', () => {
  it('gera o primeiro ID numérico sem utilizar zero', async () => {
    const repositorio = new InMemoryPensamentoRepository();

    await expect(repositorio.criar(primeiro)).resolves.toEqual({ id: 1, ...primeiro });
  });

  it('gera IDs sequenciais em criações sucessivas', async () => {
    const repositorio = new InMemoryPensamentoRepository();

    const criado1 = await repositorio.criar(primeiro);
    const criado2 = await repositorio.criar({ ...primeiro, conteudo: 'Outra ideia' });

    expect([criado1.id, criado2.id]).toEqual([1, 2]);
  });

  it('persiste os campos recebidos e permite recuperá-los', async () => {
    const repositorio = new InMemoryPensamentoRepository();
    const criado = await repositorio.criar(primeiro);

    await expect(repositorio.buscarPorId(criado.id)).resolves.toEqual({ id: 1, ...primeiro });
    await expect(repositorio.listar()).resolves.toEqual([{ id: 1, ...primeiro }]);
  });

  it('inicializa com registros existentes e continua após o maior ID sem colisão', async () => {
    const repositorio = new InMemoryPensamentoRepository([
      existente,
      { ...existente, id: 2, conteudo: 'Registro de ID menor' },
    ]);

    await expect(repositorio.criar(primeiro)).resolves.toEqual({ id: 8, ...primeiro });
  });

  it('preserva os registros anteriores após novas criações', async () => {
    const repositorio = new InMemoryPensamentoRepository([existente]);

    await repositorio.criar(primeiro);

    await expect(repositorio.buscarPorId(existente.id)).resolves.toEqual(existente);
    await expect(repositorio.listar()).resolves.toEqual([existente, { id: 8, ...primeiro }]);
  });

  it('não modifica objetos recebidos e não expõe referências internas mutáveis', async () => {
    const entrada = { ...primeiro };
    const repositorio = new InMemoryPensamentoRepository([existente]);

    const criado = await repositorio.criar(entrada);
    entrada.conteudo = 'Alteração externa';
    criado.autoria = 'Alteração no retorno';

    const lido = await repositorio.buscarPorId(8);
    expect(lido).toEqual({ id: 8, ...primeiro });
    if (lido) lido.conteudo = 'Alteração na leitura';
    await expect(repositorio.buscarPorId(8)).resolves.toEqual({ id: 8, ...primeiro });
    await expect(repositorio.buscarPorId(7)).resolves.toEqual(existente);
  });

  it('lista todos os pensamentos, exceto o registro técnico de ID zero', async () => {
    const repositorio = new InMemoryPensamentoRepository(pensamentosParaListagem);

    await expect(repositorio.listar()).resolves.toEqual(pensamentosParaListagem.filter(({ id }) => id !== 0));
  });

  it.each([
    ['conteudo', 'salva', 11],
    ['autoria', 'Beatriz', 11],
    ['modelo', 'azul', 11],
  ])('pesquisa por substring no campo %s', async (_campo, q, idEsperado) => {
    const repositorio = new InMemoryPensamentoRepository(pensamentosParaListagem);

    await expect(repositorio.listar({ q })).resolves.toEqual([
      pensamentosParaListagem.find(({ id }) => id === idEsperado),
    ]);
  });

  it('pesquisa sem distinguir maiúsculas de minúsculas, por correspondência parcial e após trim', async () => {
    const repositorio = new InMemoryPensamentoRepository(pensamentosParaListagem);

    await expect(repositorio.listar({ q: '  GuLaR  ' })).resolves.toEqual([pensamentosParaListagem[0]]);
  });

  it.each([undefined, '', '  ', 'a', 'ab', ' a '])(
    'ignora o filtro textual quando q é ausente, vazio ou tem menos de 3 caracteres após trim (%j)',
    async (q) => {
      const repositorio = new InMemoryPensamentoRepository(pensamentosParaListagem);

      await expect(repositorio.listar(q === undefined ? undefined : { q })).resolves.toEqual(
        pensamentosParaListagem.filter(({ id }) => id !== 0),
      );
    },
  );

  it('com favorito=true retorna somente pensamentos favoritos', async () => {
    const repositorio = new InMemoryPensamentoRepository(pensamentosParaListagem);

    await expect(repositorio.listar({ favorito: true })).resolves.toEqual([pensamentosParaListagem[0]]);
  });

  it('com favorito=false não aplica filtro de favoritos', async () => {
    const repositorio = new InMemoryPensamentoRepository(pensamentosParaListagem);

    await expect(repositorio.listar({ favorito: false })).resolves.toEqual(
      pensamentosParaListagem.filter(({ id }) => id !== 0),
    );
  });

  it('combina pesquisa textual e favorito=true com lógica AND', async () => {
    const repositorio = new InMemoryPensamentoRepository(pensamentosParaListagem);

    await expect(repositorio.listar({ q: 'ideia', favorito: true })).resolves.toEqual([
      pensamentosParaListagem[0],
    ]);
  });

  it('devolve cópias e não altera os registros originais ou internos ao filtrar', async () => {
    const originais = pensamentosParaListagem.map((pensamento) => ({ ...pensamento }));
    const repositorio = new InMemoryPensamentoRepository(pensamentosParaListagem);
    const resultado = await repositorio.listar({ q: 'ideia' });

    resultado[0]!.conteudo = 'Alteração no resultado';

    expect(pensamentosParaListagem).toEqual(originais);
    await expect(repositorio.listar({ q: 'ideia' })).resolves.toEqual([
      pensamentosParaListagem[0],
      pensamentosParaListagem[1],
    ]);
  });
});
