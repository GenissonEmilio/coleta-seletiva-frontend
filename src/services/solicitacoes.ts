import type { Page } from '../types/api';
import type {
  FiltrosSolicitacao, HistoricoSolicitacao, SolicitacaoAgendamentoRequest, SolicitacaoConclusaoRequest,
  SolicitacaoCorrecaoRequest, SolicitacaoEncerramentoRequest, SolicitacaoReagendamentoRequest, SolicitacaoRequest,
  SolicitacaoResponse, SolicitacaoResumoResponse, SolicitacaoVersaoRequest,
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

  agendar(id: number, request: SolicitacaoAgendamentoRequest) {
    return api.post<SolicitacaoResponse>(`/solicitacoes/${id}/agendamento`, request);
  },

  recusar(id: number, request: SolicitacaoEncerramentoRequest) {
    return api.post<SolicitacaoResponse>(`/solicitacoes/${id}/recusa`, request);
  },

  cancelar(id: number, request: SolicitacaoEncerramentoRequest) {
    return api.post<SolicitacaoResponse>(`/solicitacoes/${id}/cancelamento`, request);
  },

  iniciar(id: number, request: SolicitacaoVersaoRequest) {
    return api.post<SolicitacaoResponse>(`/solicitacoes/${id}/inicio`, request);
  },

  concluir(id: number, request: SolicitacaoConclusaoRequest) {
    return api.post<SolicitacaoResponse>(`/solicitacoes/${id}/conclusao`, request);
  },

  reagendar(id: number, request: SolicitacaoReagendamentoRequest) {
    return api.post<SolicitacaoResponse>(`/solicitacoes/${id}/reagendamento`, request);
  },

  registrarTentativaSemSucesso(id: number, request: SolicitacaoReagendamentoRequest) {
    return api.post<SolicitacaoResponse>(`/solicitacoes/${id}/tentativa-sem-sucesso`, request);
  },
};