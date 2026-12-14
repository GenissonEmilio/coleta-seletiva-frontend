export interface OperadorRequest {
  nome: string;
  email: string;
}

export interface PontoVinculado {
  id: number;
  nome: string;
}

export interface OperadorResponse extends OperadorRequest {
  id: number;
  ativo: boolean;
  pontos: PontoVinculado[];
}