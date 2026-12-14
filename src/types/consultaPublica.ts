import type { PageParams } from './api';
import type { EnderecoRequest } from './morador';
import type { PontoMaterialResponse } from './pontoMaterial';

export interface BuscaPublicaParams extends PageParams {
  nome?: string;
  municipio?: string;
  bairro?: string;
  materialId?: number;
}

export interface PontoPublicoResponse extends EnderecoRequest {
  id: number;
  nome: string;
  contato: string | null;
  horarios: string | null;
  recolhimentoDomiciliar: boolean;
}

export interface PontoPublicoDetalheResponse {
  ponto: PontoPublicoResponse;
  materiais: PontoMaterialResponse[];
}