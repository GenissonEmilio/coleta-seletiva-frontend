import type { UnidadeMaterial } from './material';

export interface PontoMaterialRequest {
  observacoes: string | null;
  limitePorSolicitacao: number | null;
}

export interface PontoMaterialResponse extends PontoMaterialRequest {
  pontoId: number;
  materialId: number;
  nomeMaterial: string;
  unidade: UnidadeMaterial;
  orientacaoPreparo: string | null;
}