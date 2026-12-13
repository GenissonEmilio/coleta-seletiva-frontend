import type { Page, PageParams } from '../types/api';
import type { MaterialRequest, MaterialResponse } from '../types/material';
import { api } from './http';

interface MateriaisParams extends PageParams {
  ativo?: boolean;
}

export const materiaisService = {
  listar({ ativo, page, size }: MateriaisParams = {}, signal?: AbortSignal) {
    return api.get<Page<MaterialResponse>>('/materiais', { ativo, page, size }, { signal });
  },
  buscar(id: number, signal?: AbortSignal) {
    return api.get<MaterialResponse>(`/materiais/${id}`, undefined, { signal });
  },
  cadastrar(request: MaterialRequest) {
    return api.post<MaterialResponse>('/materiais', request);
  },
  atualizar(id: number, request: MaterialRequest) {
    return api.put<MaterialResponse>(`/materiais/${id}`, request);
  },
  alterarSituacao(id: number, ativo: boolean) {
    return api.patch<MaterialResponse>(`/materiais/${id}/situacao`, { ativo });
  },
};
