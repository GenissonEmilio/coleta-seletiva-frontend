import type { UnidadeMaterial } from './material';
import type { EnderecoRequest } from './morador';

export type SituacaoSolicitacao =
  | 'SOLICITADA' | 'AGENDADA' | 'RECUSADA' | 'CANCELADA' | 'EM_RECOLHIMENTO' | 'CONCLUIDA';

export interface ItemSolicitacaoRequest {
  materialId: number;
  quantidadeEstimada: number;
}

export interface SolicitacaoRequest {
  enderecoId: number;
  pontoId: number;
  observacoes: string | null;
  itens: ItemSolicitacaoRequest[];
}

export interface SolicitacaoCorrecaoRequest {
  versao: number;
  enderecoId: number;
  itens: ItemSolicitacaoRequest[];
}

export interface SolicitacaoAgendamentoRequest {
  versao: number;
  agendadaPara: string;
}

/** Corpo comum de recusa e cancelamento. */
export interface SolicitacaoEncerramentoRequest {
  versao: number;
  motivo: string;
}

/** Corpo do início do recolhimento: só a versão lida. */
export interface SolicitacaoVersaoRequest {
  versao: number;
}

export interface ItemConclusaoRequest {
  materialId: number;
  quantidadeEfetiva: number;
}

/** Conclusão: uma quantidade efetiva por material da solicitação, na unidade copiada. */
export interface SolicitacaoConclusaoRequest {
  versao: number;
  itens: ItemConclusaoRequest[];
}

/** Corpo comum do reagendamento e da tentativa sem sucesso: novo horário futuro e motivo. */
export interface SolicitacaoReagendamentoRequest extends SolicitacaoAgendamentoRequest {
  motivo: string;
}

export interface EnderecoCopiado extends EnderecoRequest {
  enderecoId: number;
}

export interface ItemSolicitacao extends ItemSolicitacaoRequest {
  nomeMaterial: string;
  unidade: UnidadeMaterial;
  quantidadeEfetiva: number | null;
}

export interface HistoricoSolicitacao {
  situacaoAnterior: SituacaoSolicitacao | null;
  situacaoNova: SituacaoSolicitacao;
  ocorridoEm: string;
  responsavelTipo: 'MORADOR' | 'OPERADOR' | 'ADMIN';
  responsavelId: number | null;
  motivo: string | null;
  agendamentoNovo: string | null;
}

export interface SolicitacaoResponse {
  id: number;
  protocolo: string;
  situacao: SituacaoSolicitacao;
  versao: number;
  criadaEm: string;
  agendadaPara: string | null;
  concluidaEm: string | null;
  moradorId: number;
  pontoId: number;
  endereco: EnderecoCopiado;
  observacoes: string | null;
  itens: ItemSolicitacao[];
  historico: HistoricoSolicitacao[];
}

export interface SolicitacaoResumoResponse extends Pick<SolicitacaoResponse,
  'id' | 'protocolo' | 'situacao' | 'criadaEm' | 'agendadaPara' | 'concluidaEm' | 'moradorId' | 'pontoId'> {
  nomePonto: string;
}

export interface FiltrosSolicitacao {
  inicio?: string;
  fim?: string;
  situacao?: SituacaoSolicitacao;
  pontoId?: number;
  page?: number;
  size?: number;
}