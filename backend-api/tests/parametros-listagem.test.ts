import { describe, expect, it } from 'vitest';

import {
  lerInteiroPositivo,
  ParametroInvalidoError,
  validarParametrosUnicos,
} from '../src/handlers/parametros-listagem.js';

describe('lerInteiroPositivo', () => {
  it('deve utilizar o valor padrão quando o parâmetro estiver ausente', () => {
    expect(lerInteiroPositivo(undefined, '_page', 1)).toBe(1);
  });

  it('deve aceitar um inteiro positivo', () => {
    expect(lerInteiroPositivo('2', '_page', 1)).toBe(2);
  });

  it.each(['0', '-1', '1.5', 'abc', '', ' 2', '+2'])(
    'deve rejeitar o valor inválido "%s"',
    (valor) => {
      expect(() =>
        lerInteiroPositivo(valor, '_page', 1),
      ).toThrow(ParametroInvalidoError);
    },
  );

  it('deve rejeitar valores acima do limite máximo', () => {
    expect(() =>
      lerInteiroPositivo('101', '_limit', 6, 100),
    ).toThrow(ParametroInvalidoError);
  });

  it('deve aceitar o valor máximo permitido', () => {
    expect(lerInteiroPositivo('100', '_limit', 6, 100)).toBe(100);
  });

  it('deve rejeitar números acima da precisão segura do JavaScript', () => {
    expect(() =>
      lerInteiroPositivo('9007199254740992', '_page', 1),
    ).toThrow(ParametroInvalidoError);
  });
});

describe('validarParametrosUnicos', () => {
  it('deve aceitar parâmetros diferentes', () => {
    expect(() =>
      validarParametrosUnicos('_page=1&_limit=6', ['_page', '_limit']),
    ).not.toThrow();
  });

  it('deve aceitar query string vazia', () => {
    expect(() =>
      validarParametrosUnicos('', ['_page', '_limit']),
    ).not.toThrow();
  });

  it('deve rejeitar parâmetro repetido', () => {
    expect(() =>
      validarParametrosUnicos('_page=1&_page=2', ['_page']),
    ).toThrow(ParametroInvalidoError);
  });

  it('deve rejeitar repetição de qualquer parâmetro monitorado', () => {
    expect(() =>
      validarParametrosUnicos('_page=1&_limit=6&_limit=10', [
        '_page',
        '_limit',
      ]),
    ).toThrow(ParametroInvalidoError);
  });

  it('deve aceitar parâmetros não monitorados repetidos', () => {
    expect(() =>
      validarParametrosUnicos('_page=1&outro=a&outro=b', ['_page']),
    ).not.toThrow();
  });

  it('deve reconhecer nomes de parâmetros codificados na URL', () => {
    expect(() =>
      validarParametrosUnicos('%5Fpage=1&%5Fpage=2', ['_page']),
    ).toThrow(ParametroInvalidoError);
  });
});
