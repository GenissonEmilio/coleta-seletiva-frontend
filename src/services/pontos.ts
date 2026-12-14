import type { Page, PageParams } from '../types/api';
import type { PontoRequest, PontoResponse } from '../types/ponto';
import { api } from './http';

interface PontosParams extends PageParams {
  ativo?: boolean;
}

export const pontosService = {
  listar({ ativo, page, size }: PontosParams, signal?: AbortSignal) {
    return api.get<Page<PontoResponse>>('/pontos', { ativo, page, size }, { signal });
  },

  buscar(id: number, signal?: AbortSignal) {
    return api.get<PontoResponse>(`/pontos/${id}`, undefined, { signal });
  },

  cadastrar(ponto: PontoRequest) {
    return api.post<PontoResponse>('/pontos', ponto);
  },

  atualizar(id: number, ponto: PontoRequest) {
    return api.put<PontoResponse>(`/pontos/${id}`, ponto);
  },

  alterarSituacao(id: number, ativo: boolean) {
    return api.patch<PontoResponse>(`/pontos/${id}/situacao`, { ativo });
  },
};