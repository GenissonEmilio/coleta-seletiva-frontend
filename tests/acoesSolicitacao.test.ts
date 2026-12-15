import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  acoesDisponiveis, classificarFalha, dadosReagendamento, descreverMudanca, errosDosItens, formatarHoraDigitada,
  instanteAgendamento, lerHistorico, quantidadesEfetivas,
} from '../src/components/acoesSolicitacao';
import { ApiError } from '../src/services/http';
import type { Contexto } from '../src/types/api';
import type { HistoricoSolicitacao } from '../src/types/solicitacao';

const operador: Contexto = { tipo: 'OPERADOR', id: 7, nome: 'Operador fictício', pontoIds: [1] };
const morador: Contexto = { tipo: 'MORADOR', id: 3, nome: 'Morador fictício', pontoIds: [] };
const admin: Contexto = { tipo: 'ADMINISTRADOR', id: null, nome: 'Admin fictício', pontoIds: [] };
const base = { pontoId: 1, moradorId: 3 };

test('operador do ponto: agenda, recusa e cancela solicitada; inicia, reagenda ou cancela agendada; conclui ou registra tentativa', () => {
  assert.deepEqual(acoesDisponiveis(operador, { ...base, situacao: 'SOLICITADA' }), ['agendar', 'recusar', 'cancelar']);
  assert.deepEqual(acoesDisponiveis(operador, { ...base, situacao: 'AGENDADA' }), ['iniciar', 'reagendar', 'cancelar']);
  assert.deepEqual(acoesDisponiveis(operador, { ...base, situacao: 'EM_RECOLHIMENTO' }), ['concluir', 'registrarTentativa']);
  assert.deepEqual(acoesDisponiveis(operador, { ...base, pontoId: 2, situacao: 'AGENDADA' }), []);
  assert.deepEqual(acoesDisponiveis(operador, { ...base, pontoId: 2, situacao: 'EM_RECOLHIMENTO' }), []);
});

test('morador não inicia nem conclui; situação final não oferece ações', () => {
  assert.deepEqual(acoesDisponiveis(morador, { ...base, situacao: 'EM_RECOLHIMENTO' }), []);
  assert.deepEqual(acoesDisponiveis(admin, { ...base, situacao: 'EM_RECOLHIMENTO' }), []);
  for (const situacao of ['CONCLUIDA', 'RECUSADA', 'CANCELADA'] as const) {
    assert.deepEqual(acoesDisponiveis(operador, { ...base, situacao }), []);
    assert.deepEqual(acoesDisponiveis(morador, { ...base, situacao }), []);
  }
});

test('morador dono só cancela; outro morador e administrador não veem ações', () => {
  assert.deepEqual(acoesDisponiveis(morador, { ...base, situacao: 'SOLICITADA' }), ['cancelar']);
  assert.deepEqual(acoesDisponiveis(morador, { ...base, situacao: 'AGENDADA' }), ['cancelar']);
  assert.deepEqual(acoesDisponiveis(morador, { ...base, moradorId: 9, situacao: 'SOLICITADA' }), []);
  assert.deepEqual(acoesDisponiveis(admin, { ...base, situacao: 'SOLICITADA' }), []);
});

test('agendamento converte data e hora locais para ISO com offset -03:00', () => {
  const agora = new Date('2026-12-15T12:00:00-03:00');
  assert.deepEqual(instanteAgendamento('16/12/2026', '14:30', agora),
    { agendadaPara: '2026-12-16T14:30:00-03:00', erros: {} });
});

test('agendamento rejeita data passada, o próprio instante atual e valores inválidos', () => {
  const agora = new Date('2026-12-15T12:00:00-03:00');
  assert.equal(instanteAgendamento('14/12/2026', '10:00', agora).erros.data, 'Escolha uma data e hora futuras.');
  assert.equal(instanteAgendamento('15/12/2026', '12:00', agora).agendadaPara, undefined);
  assert.ok(instanteAgendamento('31/02/2027', '10:00', agora).erros.data);
  assert.ok(instanteAgendamento('16/12/2026', '24:00', agora).erros.hora);
  assert.ok(instanteAgendamento('16/12/2026', '9:5', agora).erros.hora);
});

test('máscara de hora aceita só dígitos e insere os dois-pontos', () => {
  assert.equal(formatarHoraDigitada('1430'), '14:30');
  assert.equal(formatarHoraDigitada('14h3'), '14:3');
  assert.equal(formatarHoraDigitada('143099'), '14:30');
});

test('versão antiga e transição proibida exigem releitura; campos e rede ficam no formulário', () => {
  assert.deepEqual(classificarFalha(new ApiError(409, 'CONFLITO_VERSAO', 'Recarregue e tente novamente.')),
    { tipo: 'conflito', mensagem: 'Outra pessoa alterou esta solicitação enquanto você decidia.' });
  assert.equal(classificarFalha(new ApiError(409, 'TRANSICAO_INVALIDA', 'Proibida.')).tipo, 'conflito');
  const campos = classificarFalha(new ApiError(400, 'ENTRADA_INVALIDA', 'Revise.',
    [{ campo: 'agendadaPara', mensagem: 'deve ser uma data e hora futuras' }]));
  assert.deepEqual(campos, { tipo: 'campos', mensagem: 'Revise.', campos: { agendadaPara: 'deve ser uma data e hora futuras' } });
  assert.equal(classificarFalha(new TypeError('Failed to fetch')).tipo, 'geral');
  assert.equal(classificarFalha(new ApiError(404, 'REGISTRO_NAO_ENCONTRADO', 'x')).mensagem,
    'Solicitação não encontrada neste contexto.');
});

test('releitura explica o que mudou desde a versão da tela', () => {
  const formatar = (iso: string) => `[${iso}]`;
  const texto = descreverMudanca(
    { situacao: 'SOLICITADA', versao: 0, agendadaPara: null },
    { situacao: 'EM_RECOLHIMENTO', versao: 2, agendadaPara: '2026-12-15T15:00:00Z' }, formatar);
  assert.match(texto, /passou de Solicitada para Em recolhimento/);
  assert.match(texto, /\[2026-12-15T15:00:00Z\]/);
  assert.match(texto, /versão 0 → 2/);
  assert.match(texto, /Nada do seu envio foi gravado/);
  assert.match(descreverMudanca({ situacao: 'AGENDADA', versao: 1, agendadaPara: null },
    { situacao: 'AGENDADA', versao: 1, agendadaPara: null }, formatar), /não encontrou mudanças/);
});

const itensConclusao = [
  { materialId: 4, unidade: 'KG' as const },
  { materialId: 3, unidade: 'UNIDADE' as const },
  { materialId: 2, unidade: 'LITRO' as const },
];

test('conclusão aceita zero em um item quando outro é positivo, com vírgula decimal', () => {
  assert.deepEqual(quantidadesEfetivas(itensConclusao, ['2,5', '0', '1.250']), {
    itens: [
      { materialId: 4, quantidadeEfetiva: 2.5 },
      { materialId: 3, quantidadeEfetiva: 0 },
      { materialId: 2, quantidadeEfetiva: 1.25 },
    ],
    erros: {},
  });
});

test('conclusão rejeita todos zero, negativos, peça fracionária, vazio e precisão demais', () => {
  const todosZero = quantidadesEfetivas(itensConclusao, ['0', '0', '0,000']);
  assert.equal(todosZero.itens, undefined);
  assert.match(todosZero.erroGeral ?? '', /maior que zero/);

  const invalidos = quantidadesEfetivas(itensConclusao, ['-1', '2,5', '']);
  assert.equal(invalidos.itens, undefined);
  assert.match(invalidos.erros[0], /negativa/);
  assert.match(invalidos.erros[1], /inteiro de peças/);
  assert.match(invalidos.erros[2], /Use 0/);

  const precisao = quantidadesEfetivas(itensConclusao, ['1,2345', '1000000000', 'abc']);
  assert.match(precisao.erros[0], /3 casas/);
  assert.match(precisao.erros[1], /9 dígitos/);
  assert.match(precisao.erros[2], /só números/);

  // "2.000" é inteiro: peça aceita.
  assert.deepEqual(quantidadesEfetivas([{ materialId: 3, unidade: 'UNIDADE' }], ['2,000']).itens,
    [{ materialId: 3, quantidadeEfetiva: 2 }]);
});

test('erros de campo da API voltam para o item da tela', () => {
  assert.deepEqual(errosDosItens({
    'itens[1].quantidadeEfetiva': 'deve ser inteira para UNIDADE', versao: 'inválida',
  }), { 1: 'deve ser inteira para UNIDADE' });
});

test('reagendamento e tentativa exigem horário futuro e motivo com texto', () => {
  const agora = new Date('2026-12-15T12:00:00-03:00');
  assert.deepEqual(dadosReagendamento('16/12/2026', '09:30', '  Portão fechado  ', agora), {
    agendadaPara: '2026-12-16T09:30:00-03:00', motivo: 'Portão fechado', erros: {},
  });
  assert.deepEqual(dadosReagendamento('14/12/2026', '09:30', '   ', agora).erros, {
    data: 'Escolha uma data e hora futuras.', motivo: 'Informe o motivo. Ele fica no histórico da solicitação.',
  });
  const soData = dadosReagendamento('14/12/2026', '09:30', 'Chuva forte', agora);
  assert.equal(soData.agendadaPara, undefined);
  assert.deepEqual(soData.erros, { data: 'Escolha uma data e hora futuras.' });
});

test('histórico nomeia reagendamentos e tentativas e guarda o horário anterior de cada troca', () => {
  const evento = (situacaoAnterior: HistoricoSolicitacao['situacaoAnterior'], situacaoNova: HistoricoSolicitacao['situacaoNova'],
    agendamentoNovo: string | null = null, motivo: string | null = null): HistoricoSolicitacao => ({
    situacaoAnterior, situacaoNova, ocorridoEm: '2026-12-15T10:00:00Z', responsavelTipo: 'OPERADOR', responsavelId: 1,
    motivo, agendamentoNovo,
  });
  const lidos = lerHistorico([
    evento(null, 'SOLICITADA'),
    evento('SOLICITADA', 'AGENDADA', 'A'),
    evento('AGENDADA', 'AGENDADA', 'B', 'Ajuste de rota'),
    evento('AGENDADA', 'EM_RECOLHIMENTO'),
    evento('EM_RECOLHIMENTO', 'AGENDADA', 'C', 'Portão fechado'),
    evento('AGENDADA', 'EM_RECOLHIMENTO'),
    evento('EM_RECOLHIMENTO', 'AGENDADA', 'D', 'Ninguém atendeu'),
  ]);
  assert.deepEqual(lidos.map(({ titulo, agendamentoAnterior }) => [titulo, agendamentoAnterior]), [
    ['Solicitada', null],
    ['Solicitada → Agendada', null],
    ['Reagendada', 'A'],
    ['Agendada → Em recolhimento', null],
    ['1ª tentativa sem sucesso', 'B'],
    ['Agendada → Em recolhimento', null],
    ['2ª tentativa sem sucesso', 'C'],
  ]);
  assert.equal(lidos[4].motivo, 'Portão fechado');
});
