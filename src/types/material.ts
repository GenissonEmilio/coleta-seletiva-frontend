export type UnidadeMaterial = 'KG' | 'LITRO' | 'UNIDADE';

export interface MaterialRequest {
  nome: string;
  descricao?: string | null;
  unidade: UnidadeMaterial;
  orientacaoPreparo?: string | null;
}

export interface MaterialResponse {
  id: number;
  nome: string;
  descricao: string | null;
  unidade: UnidadeMaterial;
  orientacaoPreparo: string | null;
  ativo: boolean;
}
