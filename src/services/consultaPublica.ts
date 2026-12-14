import type { Page, PageParams } from '../types/api';
import type { BuscaPublicaParams, PontoPublicoDetalheResponse, PontoPublicoResponse } from '../types/consultaPublica';
import type { MaterialResponse } from '../types/material';
import { api } from './http';

type PaginaPublica<T> = Page<T> | (Omit<Page<T>, 'number'> & { page: number });

function normalizarPagina<T>(pagina: PaginaPublica<T>): Page<T> {
  return 'number' in pagina ? pagina : { ...pagina, number: pagina.page };
}

export const consultaPublicaService = {
  buscarPontos({ nome, municipio, bairro, materialId, page, size }: BuscaPublicaParams = {}, signal?: AbortSignal) {
    return api.get<PaginaPublica<PontoPublicoResponse>>(
      '/publico/pontos', { nome, municipio, bairro, materialId, page, size }, { anonymous: true, signal },
    ).then(normalizarPagina);
  },

  detalharPonto(id: number, signal?: AbortSignal) {
    return api.get<PontoPublicoDetalheResponse>(`/publico/pontos/${id}`, undefined, { anonymous: true, signal });
  },

  listarMateriais({ page, size }: PageParams = {}, signal?: AbortSignal) {
    return api.get<PaginaPublica<MaterialResponse>>(
      '/publico/materiais', { page, size }, { anonymous: true, signal },
    ).then(normalizarPagina);
  },
};