import type { SolicitacaoCorrecaoRequest, SolicitacaoRequest, SolicitacaoResponse } from '../types/solicitacao';
import { api } from './http';

export const solicitacoesService = {
  criar(request: SolicitacaoRequest) {
    return api.post<SolicitacaoResponse>('/solicitacoes', request);
  },

  buscar(id: number, signal?: AbortSignal) {
    return api.get<SolicitacaoResponse>(`/solicitacoes/${id}`, undefined, { signal });
  },

  corrigir(id: number, request: SolicitacaoCorrecaoRequest) {
    return api.put<SolicitacaoResponse>(`/solicitacoes/${id}/dados`, request);
  },
};