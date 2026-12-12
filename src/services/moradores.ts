import type { MoradorRequest, MoradorResponse } from '../types/morador';
import { api } from './http';

const path = '/moradores';

export const moradoresService = {
  cadastrar(request: MoradorRequest, signal?: AbortSignal) {
    return api.post<MoradorResponse>(path, request, { signal });
  },
  buscar(id: number, signal?: AbortSignal) {
    return api.get<MoradorResponse>(`${path}/${id}`, undefined, { signal });
  },
  atualizar(id: number, request: MoradorRequest, signal?: AbortSignal) {
    return api.put<MoradorResponse>(`${path}/${id}`, request, { signal });
  },
  alterarSituacao(id: number, ativo: boolean, signal?: AbortSignal) {
    return api.patch<MoradorResponse>(`${path}/${id}/situacao`, { ativo }, { signal });
  },
};
