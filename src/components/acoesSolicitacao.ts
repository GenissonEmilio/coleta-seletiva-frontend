import type { Contexto } from '../types/api';
import type { SituacaoSolicitacao, SolicitacaoResponse } from '../types/solicitacao';
import { asApiError } from '../services/http';
import type { BadgeTone } from './ui';

export const rotulosSituacao: Record<SituacaoSolicitacao, string> = {
  SOLICITADA: 'Solicitada', AGENDADA: 'Agendada', EM_RECOLHIMENTO: 'Em recolhimento',
  CONCLUIDA: 'Concluída', RECUSADA: 'Recusada', CANCELADA: 'Cancelada',
};

/** Cor do selo de cada situação: abertas em azul/âmbar, em andamento e concluída em verde, encerradas sem coleta em vermelho/cinza. */
export const tomSituacao: Record<SituacaoSolicitacao, BadgeTone> = {
  SOLICITADA: 'info', AGENDADA: 'warning', EM_RECOLHIMENTO: 'progress',
  CONCLUIDA: 'success', RECUSADA: 'danger', CANCELADA: 'neutral',
};

/** Fuso usado nas telas (o mesmo da exibição das datas). Aracaju não tem horário de verão. */
export const OFFSET_LOCAL = '-03:00';

export const formatoData = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Fortaleza', dateStyle: 'short', timeStyle: 'short',
});

export function formatarDataHora(iso: string) {
  return formatoData.format(new Date(iso));
}

export type AcaoSolicitacao = 'agendar' | 'recusar' | 'cancelar';

type DadosDoContexto = Pick<SolicitacaoResponse, 'situacao' | 'pontoId' | 'moradorId'>;

/**
 * Ações que o ator vê para a solicitação. É só apresentação: a API continua decidindo
 * permissão e transição (403, 404 e 409).
 */
export function acoesDisponiveis(contexto: Contexto, solicitacao: DadosDoContexto): AcaoSolicitacao[] {
  const { situacao } = solicitacao;

  if (contexto.tipo === 'OPERADOR' && contexto.pontoIds.includes(solicitacao.pontoId)) {
    if (situacao === 'SOLICITADA') return ['agendar', 'recusar', 'cancelar'];
    if (situacao === 'AGENDADA') return ['cancelar'];
    return [];
  }

  if (contexto.tipo === 'MORADOR' && contexto.id === solicitacao.moradorId) {
    return situacao === 'SOLICITADA' || situacao === 'AGENDADA' ? ['cancelar'] : [];
  }

  return [];
}

export function formatarDataDigitada(valor: string) {
  const digitos = valor.replace(/\D/g, '').slice(0, 8);
  return [digitos.slice(0, 2), digitos.slice(2, 4), digitos.slice(4)].filter(Boolean).join('/');
}

export function formatarHoraDigitada(valor: string) {
  const digitos = valor.replace(/\D/g, '').slice(0, 4);
  return [digitos.slice(0, 2), digitos.slice(2)].filter(Boolean).join(':');
}

export interface ResultadoAgendamento {
  agendadaPara?: string;
  erros: { data?: string; hora?: string };
}

/** Converte data DD/MM/AAAA e hora HH:MM locais em ISO 8601 com offset e confere se é futura. */
export function instanteAgendamento(data: string, hora: string, agora: Date): ResultadoAgendamento {
  const erros: ResultadoAgendamento['erros'] = {};
  const partesData = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(data.trim());
  const partesHora = /^(\d{2}):(\d{2})$/.exec(hora.trim());

  let dia = '';
  if (partesData) {
    const [, dd, mm, aaaa] = partesData;
    const iso = `${aaaa}-${mm}-${dd}`;
    const civil = new Date(`${iso}T00:00:00Z`);
    if (aaaa !== '0000' && !Number.isNaN(civil.getTime()) && civil.toISOString().slice(0, 10) === iso) dia = iso;
  }
  if (!dia) erros.data = 'Informe uma data válida em DD/MM/AAAA.';
  if (!partesHora || Number(partesHora[1]) > 23 || Number(partesHora[2]) > 59) {
    erros.hora = 'Informe um horário válido em HH:MM.';
  }
  if (erros.data || erros.hora) return { erros };

  const agendadaPara = `${dia}T${hora.trim()}:00${OFFSET_LOCAL}`;
  if (Date.parse(agendadaPara) <= agora.getTime()) {
    return { erros: { data: 'Escolha uma data e hora futuras.' } };
  }
  return { agendadaPara, erros };
}

export type FalhaAcao =
  | { tipo: 'conflito'; mensagem: string }
  | { tipo: 'campos'; mensagem: string; campos: Record<string, string> }
  | { tipo: 'geral'; mensagem: string };

/** Classifica a falha de uma ação. Conflito exige reler antes de qualquer novo envio. */
export function classificarFalha(falha: unknown): FalhaAcao {
  const erro = asApiError(falha);

  // Texto próprio: o da API manda "recarregar", e a tela já oferece a releitura logo abaixo.
  if (erro.codigo === 'CONFLITO_VERSAO') {
    return { tipo: 'conflito', mensagem: 'Outra pessoa alterou esta solicitação enquanto você decidia.' };
  }
  if (erro.codigo === 'TRANSICAO_INVALIDA') {
    return { tipo: 'conflito', mensagem: 'A ação não é mais permitida na situação atual da solicitação.' };
  }
  if (erro.status === 400 && erro.errosCampos.length) {
    return {
      tipo: 'campos', mensagem: erro.message,
      campos: Object.fromEntries(erro.errosCampos.map(({ campo, mensagem }) => [campo, mensagem])),
    };
  }
  if (erro.status === 404) return { tipo: 'geral', mensagem: 'Solicitação não encontrada neste contexto.' };
  return { tipo: 'geral', mensagem: erro.message };
}

type Retrato = Pick<SolicitacaoResponse, 'situacao' | 'versao' | 'agendadaPara'>;

/** Explica, depois da releitura, o que mudou desde a versão que o usuário tinha na tela. */
export function descreverMudanca(antes: Retrato, depois: Retrato, formatarData: (iso: string) => string) {
  const mudancas: string[] = [];

  if (antes.situacao !== depois.situacao) {
    mudancas.push(`a situação passou de ${rotulosSituacao[antes.situacao]} para ${rotulosSituacao[depois.situacao]}`);
  }
  if (antes.agendadaPara !== depois.agendadaPara) {
    mudancas.push(depois.agendadaPara
      ? `o agendamento agora é ${formatarData(depois.agendadaPara)}`
      : 'o agendamento foi removido');
  }
  if (!mudancas.length && antes.versao !== depois.versao) mudancas.push('os dados da solicitação foram alterados');

  if (!mudancas.length) {
    return 'A releitura não encontrou mudanças. Confira os dados e, se ainda quiser, repita a ação.';
  }
  const resumo = mudancas.join(' e ');
  return `Enquanto você decidia, ${resumo} (versão ${antes.versao} → ${depois.versao}). `
    + 'Nada do seu envio foi gravado. Confira os dados atuais antes de decidir de novo.';
}
