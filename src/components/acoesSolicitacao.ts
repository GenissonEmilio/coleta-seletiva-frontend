import type { Contexto } from '../types/api';
import type { UnidadeMaterial } from '../types/material';
import type {
  HistoricoSolicitacao, ItemConclusaoRequest, ItemSolicitacao, SituacaoSolicitacao, SolicitacaoResponse,
} from '../types/solicitacao';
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

export type AcaoSolicitacao = 'agendar' | 'recusar' | 'cancelar' | 'iniciar' | 'concluir' | 'reagendar' | 'registrarTentativa';

type DadosDoContexto = Pick<SolicitacaoResponse, 'situacao' | 'pontoId' | 'moradorId'>;

/**
 * Ações que o ator vê para a solicitação. É só apresentação: a API continua decidindo
 * permissão e transição (403, 404 e 409).
 */
export function acoesDisponiveis(contexto: Contexto, solicitacao: DadosDoContexto): AcaoSolicitacao[] {
  const { situacao } = solicitacao;

  if (contexto.tipo === 'OPERADOR' && contexto.pontoIds.includes(solicitacao.pontoId)) {
    if (situacao === 'SOLICITADA') return ['agendar', 'recusar', 'cancelar'];
    if (situacao === 'AGENDADA') return ['iniciar', 'reagendar', 'cancelar'];
    if (situacao === 'EM_RECOLHIMENTO') return ['concluir', 'registrarTentativa'];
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

export interface ResultadoReagendamento extends ResultadoAgendamento {
  motivo?: string;
  erros: ResultadoAgendamento['erros'] & { motivo?: string };
}

/** Reagendamento e tentativa sem sucesso: horário futuro (como no agendamento) e motivo com texto. */
export function dadosReagendamento(data: string, hora: string, motivo: string, agora: Date): ResultadoReagendamento {
  const { agendadaPara, erros } = instanteAgendamento(data, hora, agora);
  const texto = motivo.trim();
  if (!texto) return { erros: { ...erros, motivo: 'Informe o motivo. Ele fica no histórico da solicitação.' } };
  return agendadaPara ? { agendadaPara, motivo: texto, erros } : { erros };
}

export interface EventoLido extends HistoricoSolicitacao {
  titulo: string;
  /** Horário que valia antes deste evento, quando ele troca o agendamento. */
  agendamentoAnterior: string | null;
}

/**
 * Nomeia cada evento do histórico (em ordem cronológica) e guarda o horário que ele substituiu.
 * AGENDADA → AGENDADA é reagendamento; EM_RECOLHIMENTO → AGENDADA é tentativa sem sucesso, numerada.
 */
export function lerHistorico(eventos: HistoricoSolicitacao[]): EventoLido[] {
  let vigente: string | null = null;
  let tentativas = 0;
  return eventos.map((evento) => {
    const { situacaoAnterior, situacaoNova } = evento;
    let titulo = situacaoAnterior ? `${rotulosSituacao[situacaoAnterior]} → ${rotulosSituacao[situacaoNova]}` : rotulosSituacao[situacaoNova];
    if (situacaoAnterior === 'AGENDADA' && situacaoNova === 'AGENDADA') titulo = 'Reagendada';
    if (situacaoAnterior === 'EM_RECOLHIMENTO' && situacaoNova === 'AGENDADA') {
      tentativas += 1;
      titulo = `${tentativas}ª tentativa sem sucesso`;
    }
    const agendamentoAnterior = evento.agendamentoNovo ? vigente : null;
    if (evento.agendamentoNovo) vigente = evento.agendamentoNovo;
    return { ...evento, titulo, agendamentoAnterior };
  });
}

export const unidadesCurtas: Record<UnidadeMaterial, string> = { KG: 'kg', LITRO: 'L', UNIDADE: 'un.' };

/** Número para a tela, com vírgula decimal (2.5 → "2,5"). */
export function quantidadeLegivel(valor: number) {
  return String(valor).replace('.', ',');
}

export interface ResultadoConclusao {
  itens?: ItemConclusaoRequest[];
  /** Erro de cada item, pela posição na solicitação. */
  erros: Record<number, string>;
  /** Erro que vale para o conjunto (todos zero). */
  erroGeral?: string;
}

/**
 * Lê as quantidades efetivas digitadas (aceita vírgula ou ponto) e aplica as mesmas regras da
 * API: obrigatória, não negativa, até 9 dígitos inteiros e 3 casas, inteira para UNIDADE e pelo
 * menos uma positiva. A API valida de novo; aqui é só para o erro aparecer antes do envio.
 */
export function quantidadesEfetivas(itens: Pick<ItemSolicitacao, 'materialId' | 'unidade'>[], digitadas: string[]): ResultadoConclusao {
  const erros: Record<number, string> = {};
  const lidas: ItemConclusaoRequest[] = [];

  itens.forEach((item, indice) => {
    const texto = (digitadas[indice] ?? '').trim().replace(',', '.');
    if (!texto) {
      erros[indice] = 'Informe a quantidade recolhida. Use 0 se nada foi recolhido.';
      return;
    }
    if (!/^-?\d+(\.\d+)?$/.test(texto)) {
      erros[indice] = 'Informe só números, com vírgula para decimais.';
      return;
    }
    const [inteira, decimais = ''] = texto.replace('-', '').split('.');
    const valor = Number(texto);
    if (valor < 0) erros[indice] = 'A quantidade não pode ser negativa.';
    else if (item.unidade === 'UNIDADE' && !Number.isInteger(valor)) erros[indice] = 'Informe um número inteiro de peças.';
    else if (inteira.replace(/^0+(?=\d)/, '').length > 9 || decimais.replace(/0+$/, '').length > 3) {
      erros[indice] = 'Use no máximo 9 dígitos inteiros e 3 casas decimais.';
    } else lidas.push({ materialId: item.materialId, quantidadeEfetiva: valor });
  });

  if (Object.keys(erros).length) return { erros };
  if (!lidas.some((item) => item.quantidadeEfetiva > 0)) {
    return { erros, erroGeral: 'Pelo menos um material precisa ter quantidade maior que zero.' };
  }
  return { itens: lidas, erros };
}

/** Converte os erros da API (`itens[i].quantidadeEfetiva`) para a posição do item na tela. */
export function errosDosItens(campos: Record<string, string>) {
  const erros: Record<number, string> = {};
  for (const [campo, mensagem] of Object.entries(campos)) {
    const indice = /^itens\[(\d+)\]/.exec(campo)?.[1];
    if (indice !== undefined) erros[Number(indice)] = mensagem;
  }
  return erros;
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
