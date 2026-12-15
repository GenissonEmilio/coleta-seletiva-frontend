import type { UnidadeMaterial } from '../types/material';
import type { SituacaoSolicitacao } from '../types/solicitacao';
import type { SolicitacoesPorSituacao } from '../types/indicador';
import { unidadesCurtas } from './acoesSolicitacao';

/** Ordem do fluxo da solicitação, do pedido ao encerramento. */
export const ordemSituacoes: SituacaoSolicitacao[] = [
  'SOLICITADA', 'AGENDADA', 'EM_RECOLHIMENTO', 'CONCLUIDA', 'RECUSADA', 'CANCELADA',
];

export const nomesUnidades: Record<UnidadeMaterial, string> = { KG: 'Quilograma (kg)', LITRO: 'Litro (L)', UNIDADE: 'Unidade' };

/** Sempre as seis situações, na ordem do fluxo; as que a API não trouxer valem zero. */
export function totaisPorSituacao(linhas: SolicitacoesPorSituacao[]) {
  const porSituacao = new Map(linhas.map((linha) => [linha.situacao, linha.total]));
  return ordemSituacoes.map((situacao) => ({ situacao, total: porSituacao.get(situacao) ?? 0 }));
}

export function somaDosTotais(linhas: SolicitacoesPorSituacao[]) {
  return linhas.reduce((soma, linha) => soma + linha.total, 0);
}

const formatoNumero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });

/** Quantidade com a unidade copiada do item (5.75 KG → "5,75 kg"). */
export function quantidadeComUnidade(valor: number, unidade: UnidadeMaterial) {
  return `${formatoNumero.format(valor)} ${unidadesCurtas[unidade]}`;
}

export function inteiroLegivel(valor: number) {
  return formatoNumero.format(valor);
}
