import type { Page, PageParams } from '../types/api';
import type { PontoMaterialRequest, PontoMaterialResponse } from '../types/pontoMaterial';
import { api } from './http';

export const pontoMateriaisService = {
  listar(pontoId: number, { page, size }: PageParams = {}, signal?: AbortSignal) {
    return api.get<Page<PontoMaterialResponse>>(`/pontos/${pontoId}/materiais`, { page, size }, { signal });
  },

  salvar(pontoId: number, materialId: number, request: PontoMaterialRequest) {
    return api.put<PontoMaterialResponse>(`/pontos/${pontoId}/materiais/${materialId}`, request);
  },

  remover(pontoId: number, materialId: number) {
    return api.delete<void>(`/pontos/${pontoId}/materiais/${materialId}`);
  },
};