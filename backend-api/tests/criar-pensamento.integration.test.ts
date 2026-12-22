import { describe, expect, it } from 'vitest';
import { CriarPensamento } from '../src/application/criar-pensamento.js';
import { InMemoryPensamentoRepository } from '../src/infrastructure/in-memory-pensamento-repository.js';
import type { NovoPensamento } from '../src/domain/pensamento.js';

describe('CriarPensamento com InMemoryPensamentoRepository', () => {
  it('retorna o registro persistido com ID numérico', async () => {
    const repositorio = new InMemoryPensamentoRepository();
    const casoDeUso = new CriarPensamento(repositorio);
    const entrada: NovoPensamento = {
      conteudo: 'Uma ideia persistida',
      autoria: 'Ana',
      modelo: 'modelo1',
      favorito: false,
    };

    const resultado = await casoDeUso.executar(entrada);

    expect(resultado).toEqual({ id: 1, ...entrada });
    expect(typeof resultado.id).toBe('number');
    await expect(repositorio.buscarPorId(resultado.id)).resolves.toEqual(resultado);
  });
});
