import type { Page, PageParams } from '../types/api';
import type { OperadorRequest, OperadorResponse } from '../types/operador';
import { api } from './http';

export const operadoresService = {
  listar({ page, size }: PageParams = {}, signal?: AbortSignal) {
    return api.get<Page<OperadorResponse>>('/operadores', { page, size }, { signal });
  },

  buscar(id: number, signal?: AbortSignal) {
    return api.get<OperadorResponse>(`/operadores/${id}`, undefined, { signal });
  },

  cadastrar(request: OperadorRequest) {
    return api.post<OperadorResponse>('/operadores', request);
  },

  atualizar(id: number, request: OperadorRequest) {
    return api.put<OperadorResponse>(`/operadores/${id}`, request);
  },

  vincular(id: number, pontoId: number) {
    return api.put<OperadorResponse>(`/operadores/${id}/pontos/${pontoId}`);
  },

  desvincular(id: number, pontoId: number) {
    return api.delete<void>(`/operadores/${id}/pontos/${pontoId}`);
  },
};