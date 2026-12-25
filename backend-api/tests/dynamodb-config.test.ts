import { afterEach, describe, expect, it, vi } from 'vitest';

import { obterNomeTabela } from '../src/infrastructure/dynamodb-config.js';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('obterNomeTabela', () => {
  it('retorna o nome configurado pela variável de ambiente', () => {
    vi.stubEnv('MEMOTECA_TABLE_NAME', 'Memoteca');

    expect(obterNomeTabela()).toBe('Memoteca');
  });

  it.each([
    ['ausente', undefined],
    ['vazio', ''],
    ['somente espaços', '   '],
  ])('rejeita configuração %s', (_caso, valor) => {
    if (valor === undefined) {
      vi.stubEnv('MEMOTECA_TABLE_NAME', undefined);
    } else {
      vi.stubEnv('MEMOTECA_TABLE_NAME', valor);
    }

    expect(() => obterNomeTabela()).toThrow(
      'Configuração inválida: a variável de ambiente MEMOTECA_TABLE_NAME deve conter o nome da tabela.',
    );
  });

  it('remove espaços nas extremidades do nome', () => {
    vi.stubEnv('MEMOTECA_TABLE_NAME', '  Memoteca-prod  ');

    expect(obterNomeTabela()).toBe('Memoteca-prod');
  });
});
