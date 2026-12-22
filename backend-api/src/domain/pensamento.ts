/** Entidade persistida mantendo o contrato e o identificador numérico atuais. */
export interface Pensamento {
  id: number;
  conteudo: string;
  autoria: string;
  modelo: string;
  favorito: boolean;
}

/** Campos enviados na criação; o backend atribui o ID. */
export type NovoPensamento = Omit<Pensamento, 'id'>;
