import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  acoesDisponiveis, classificarFalha, descreverMudanca, formatarHoraDigitada, instanteAgendamento,
} from '../src/components/acoesSolicitacao';
import { ApiError } from '../src/services/http';
import type { Contexto } from '../src/types/api';

const operador: Contexto = { tipo: 'OPERADOR', id: 7, nome: 'Operador fictício', pontoIds: [1] };
const morador: Contexto = { tipo: 'MORADOR', id: 3, nome: 'Morador fictício', pontoIds: [] };
const admin: Contexto = { tipo: 'ADMINISTRADOR', id: null, nome: 'Admin fictício', pontoIds: [] };
const base = { pontoId: 1, moradorId: 3 };

test('operador do ponto agenda, recusa e cancela solicitada; só cancela agendada', () => {
  assert.deepEqual(acoesDisponiveis(operador, { ...base, situacao: 'SOLICITADA' }), ['agendar', 'recusar', 'cancelar']);
  assert.deepEqual(acoesDisponiveis(operador, { ...base, situacao: 'AGENDADA' }), ['cancelar']);
  assert.deepEqual(acoesDisponiveis(operador, { ...base, pontoId: 2, situacao: 'SOLICITADA' }), []);
});

test('estado iniciado ou final não oferece ações de FE-13', () => {
  for (const situacao of ['EM_RECOLHIMENTO', 'CONCLUIDA', 'RECUSADA', 'CANCELADA'] as const) {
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
