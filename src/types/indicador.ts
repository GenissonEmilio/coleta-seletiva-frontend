import type { UnidadeMaterial } from './material';
import type { SituacaoSolicitacao } from './solicitacao';

/** Limites do período em ISO 8601 com offset: `inicio` inclusivo e `fim` exclusivo. */
export interface FiltroPeriodo {
  inicio?: string;
  fim?: string;
}

export interface SolicitacoesPorSituacao {
  situacao: SituacaoSolicitacao;
  total: number;
}

/** Soma dos efetivos de um material em uma unidade copiada; o mesmo material pode aparecer em mais de uma unidade. */
export interface RecolhimentoPorMaterial {
  materialId: number;
  nomeMaterial: string;
  unidade: UnidadeMaterial;
  quantidadeEfetiva: number;
}
