import type { Contexto, ErroCampo, Page } from '../types/api';
import type { RecolhimentoPorMaterial, SolicitacoesPorSituacao } from '../types/indicador';
import type { SolicitacaoResponse } from '../types/solicitacao';
import { ordemSituacoes } from '../components/indicadores';

export interface RespostaMock { status: number; corpo: unknown }

const COM_OFFSET = /(Z|[+-]\d{2}:\d{2})$/;

function entradaInvalida(erros: ErroCampo[]): RespostaMock {
  return { status: 400, corpo: { codigo: 'ENTRADA_INVALIDA', mensagem: 'Revise os campos informados.', errosCampos: erros } };
}

/** Lê um limite do período; devolve o instante em milissegundos, `undefined` se ausente ou o erro do campo. */
function limite(params: URLSearchParams, campo: 'inicio' | 'fim'): { instante?: number; erro?: ErroCampo } {
  const texto = params.get(campo);
  if (texto === null || texto === '') return {};
  const instante = Date.parse(texto);
  if (!COM_OFFSET.test(texto) || Number.isNaN(instante)) {
    return { erro: { campo, mensagem: 'informe data e hora com fuso horário (ISO 8601)' } };
  }
  return { instante };
}

/** Soma em milésimos para não acumular erro de ponto flutuante. */
const arredondar = (valor: number) => Math.round(valor * 1000) / 1000;

/**
 * Mesmas regras da API-16: só administrador; `inicio` inclusivo e `fim` exclusivo; solicitações pela data de
 * criação e recolhimentos pela data de conclusão; efetivos de CONCLUIDA somados por material e unidade copiada.
 */
export function responderIndicadores(
  rota: 'solicitacoes' | 'recolhimentos', params: URLSearchParams, contexto: Contexto, registros: SolicitacaoResponse[],
): RespostaMock {
  if (contexto.tipo !== 'ADMINISTRADOR') {
    return { status: 403, corpo: { codigo: 'ACESSO_NEGADO', mensagem: 'Seu perfil não permite esta operação.', errosCampos: [] } };
  }

  const inicio = limite(params, 'inicio');
  const fim = limite(params, 'fim');
  const erros = [inicio.erro, fim.erro].filter((erro): erro is ErroCampo => Boolean(erro));
  if (inicio.instante !== undefined && fim.instante !== undefined && inicio.instante >= fim.instante) {
    erros.push({ campo: 'fim', mensagem: 'deve ser posterior ao início' });
  }
  const page = Number(params.get('page') ?? 0);
  const size = Number(params.get('size') ?? 20);
  if (rota === 'recolhimentos' && (!Number.isInteger(page) || page < 0)) erros.push({ campo: 'page', mensagem: 'deve ser maior ou igual a 0' });
  if (rota === 'recolhimentos' && (!Number.isInteger(size) || size < 1 || size > 100)) erros.push({ campo: 'size', mensagem: 'deve estar entre 1 e 100' });
  if (erros.length) return entradaInvalida(erros);

  const dentro = (data: string | null) => data !== null
    && (inicio.instante === undefined || Date.parse(data) >= inicio.instante)
    && (fim.instante === undefined || Date.parse(data) < fim.instante);

  if (rota === 'solicitacoes') {
    const corpo: SolicitacoesPorSituacao[] = ordemSituacoes.map((situacao) => ({
      situacao, total: registros.filter((registro) => registro.situacao === situacao && dentro(registro.criadaEm)).length,
    }));
    return { status: 200, corpo };
  }

  const grupos = new Map<string, RecolhimentoPorMaterial>();
  for (const registro of registros) {
    if (registro.situacao !== 'CONCLUIDA' || !dentro(registro.concluidaEm)) continue;
    for (const item of registro.itens) {
      if (item.quantidadeEfetiva === null) continue;
      const chave = `${item.materialId}|${item.unidade}`;
      const atual = grupos.get(chave);
      grupos.set(chave, {
        materialId: item.materialId, nomeMaterial: item.nomeMaterial, unidade: item.unidade,
        quantidadeEfetiva: arredondar((atual?.quantidadeEfetiva ?? 0) + item.quantidadeEfetiva),
      });
    }
  }
  const ordenados = [...grupos.values()].sort((a, b) =>
    a.nomeMaterial.localeCompare(b.nomeMaterial, 'pt-BR') || a.materialId - b.materialId || a.unidade.localeCompare(b.unidade));
  const pagina: Page<RecolhimentoPorMaterial> = {
    content: ordenados.slice(page * size, (page + 1) * size), number: page, size,
    totalElements: ordenados.length, totalPages: Math.ceil(ordenados.length / size),
  };
  return { status: 200, corpo: pagina };
}
