import type { Page } from '../types/api';
import type {
  FiltrosSolicitacao, HistoricoSolicitacao, SolicitacaoCorrecaoRequest, SolicitacaoRequest,
  SolicitacaoResponse, SolicitacaoResumoResponse,
} from '../types/solicitacao';
import { api } from './http';

type PaginaResumo = Page<SolicitacaoResumoResponse> | (Omit<Page<SolicitacaoResumoResponse>, 'number'> & { page: number });

export const solicitacoesService = {
  listar({ inicio, fim, situacao, pontoId, page, size }: FiltrosSolicitacao = {}, signal?: AbortSignal) {
    return api.get<PaginaResumo>('/solicitacoes', { inicio, fim, situacao, pontoId, page, size }, { signal })
      .then((pagina): Page<SolicitacaoResumoResponse> =>
        'number' in pagina ? pagina : { ...pagina, number: pagina.page });
  },

  criar(request: SolicitacaoRequest) {
    return api.post<SolicitacaoResponse>('/solicitacoes', request);
  },

  buscar(id: number, signal?: AbortSignal) {
    return api.get<SolicitacaoResponse>(`/solicitacoes/${id}`, undefined, { signal });
  },

  listarHistorico(id: number, signal?: AbortSignal) {
    return api.get<HistoricoSolicitacao[]>(`/solicitacoes/${id}/historico`, undefined, { signal });
  },

  corrigir(id: number, request: SolicitacaoCorrecaoRequest) {
    return api.put<SolicitacaoResponse>(`/solicitacoes/${id}/dados`, request);
  },
};