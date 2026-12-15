import type { Page } from '../types/api';
import type { FiltroPeriodo, RecolhimentoPorMaterial, SolicitacoesPorSituacao } from '../types/indicador';
import { api } from './http';

type PaginaRecolhimentos = Page<RecolhimentoPorMaterial> | (Omit<Page<RecolhimentoPorMaterial>, 'number'> & { page: number });

export const indicadoresService = {
  /** Totais por situação atual das solicitações criadas no período. */
  solicitacoes({ inicio, fim }: FiltroPeriodo = {}, signal?: AbortSignal) {
    return api.get<SolicitacoesPorSituacao[]>('/indicadores/solicitacoes', { inicio, fim }, { signal });
  },

  /** Efetivos das solicitações concluídas no período, por material e unidade. */
  recolhimentos({ inicio, fim, page, size }: FiltroPeriodo & { page?: number; size?: number } = {}, signal?: AbortSignal) {
    return api.get<PaginaRecolhimentos>('/indicadores/recolhimentos', { inicio, fim, page, size }, { signal })
      .then((pagina): Page<RecolhimentoPorMaterial> => ('number' in pagina ? pagina : { ...pagina, number: pagina.page }));
  },
};
