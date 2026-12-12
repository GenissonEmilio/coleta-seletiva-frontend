import type { Page, PageParams } from '../types/api';
import type { EnderecoRequest, EnderecoResponse } from '../types/morador';
import { api } from './http';

function path(moradorId: number) {
  return `/moradores/${moradorId}/enderecos`;
}

export const enderecosService = {
  listar(moradorId: number, { page, size }: PageParams = {}, signal?: AbortSignal) {
    return api.get<Page<EnderecoResponse>>(path(moradorId), { page, size }, { signal });
  },
  cadastrar(moradorId: number, request: EnderecoRequest, signal?: AbortSignal) {
    return api.post<EnderecoResponse>(path(moradorId), request, { signal });
  },
  atualizar(moradorId: number, enderecoId: number, request: EnderecoRequest, signal?: AbortSignal) {
    return api.put<EnderecoResponse>(`${path(moradorId)}/${enderecoId}`, request, { signal });
  },
};
