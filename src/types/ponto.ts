import type { EnderecoRequest } from './morador';

export interface PontoRequest extends EnderecoRequest {
  nome: string;
  contato: string | null;
  horarios: string | null;
  recolhimentoDomiciliar: boolean;
}

export interface PontoResponse extends PontoRequest {
  id: number;
  ativo: boolean;
}