import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dataCivil, descreverPeriodo, periodoDosCampos } from '../src/components/periodo';
import { inteiroLegivel, quantidadeComUnidade, somaDosTotais, totaisPorSituacao } from '../src/components/indicadores';

test('data civil vira meia-noite local com offset; o fim vale o dia seguinte inteiro', () => {
  assert.equal(dataCivil('01/11/2026', false), '2026-11-01T00:00:00-03:00');
  assert.equal(dataCivil('30/11/2026', true), '2026-12-01T00:00:00-03:00');
  assert.equal(dataCivil('31/12/2026', true), '2027-01-01T00:00:00-03:00');
  assert.equal(dataCivil('29/02/2028', true), '2028-03-01T00:00:00-03:00');
});

test('data civil rejeita formato errado, dia inexistente e ano zero', () => {
  for (const texto of ['', '1/1/2026', '2026-11-01', '31/02/2026', '00/01/2026', '15/13/2026', '01/01/0000']) {
    assert.equal(dataCivil(texto, false), undefined, texto);
  }
});

test('período aceita campos vazios, só o início ou só o fim', () => {
  assert.deepEqual(periodoDosCampos('', ''), { inicio: undefined, fim: undefined, erros: {} });
  assert.deepEqual(periodoDosCampos(' 01/11/2026 ', ''), { inicio: '2026-11-01T00:00:00-03:00', fim: undefined, erros: {} });
  assert.deepEqual(periodoDosCampos('', '30/11/2026'), { inicio: undefined, fim: '2026-12-01T00:00:00-03:00', erros: {} });
});

test('período de um único dia é válido; fim antes do início e datas inválidas dão erro no campo', () => {
  assert.deepEqual(periodoDosCampos('05/12/2026', '05/12/2026'), {
    inicio: '2026-12-05T00:00:00-03:00', fim: '2026-12-06T00:00:00-03:00', erros: {},
  });
  assert.deepEqual(periodoDosCampos('10/12/2026', '09/12/2026'), {
    erros: { fim: 'A data final deve ser igual ou posterior à inicial.' },
  });
  assert.deepEqual(periodoDosCampos('31/02/2026', 'abc'), {
    erros: { inicio: 'Informe uma data válida em DD/MM/AAAA.', fim: 'Informe uma data válida em DD/MM/AAAA.' },
  });
});

test('descrição do período usa as datas digitadas', () => {
  assert.equal(descreverPeriodo('01/11/2026', '30/11/2026'), 'De 01/11/2026 a 30/11/2026');
  assert.equal(descreverPeriodo('01/11/2026', ''), 'A partir de 01/11/2026');
  assert.equal(descreverPeriodo('', '30/11/2026'), 'Até 30/11/2026');
  assert.equal(descreverPeriodo(' ', ''), 'Todo o período');
});

test('totais por situação trazem sempre as seis situações, na ordem do fluxo', () => {
  const linhas = [{ situacao: 'CONCLUIDA' as const, total: 4 }, { situacao: 'SOLICITADA' as const, total: 2 }];
  assert.deepEqual(totaisPorSituacao(linhas).map(({ situacao, total }) => [situacao, total]), [
    ['SOLICITADA', 2], ['AGENDADA', 0], ['EM_RECOLHIMENTO', 0], ['CONCLUIDA', 4], ['RECUSADA', 0], ['CANCELADA', 0],
  ]);
  assert.equal(somaDosTotais(linhas), 6);
  assert.equal(somaDosTotais([]), 0);
});

test('quantidade usa vírgula, milhar e a unidade copiada do item', () => {
  assert.equal(quantidadeComUnidade(5.75, 'KG'), '5,75 kg');
  assert.equal(quantidadeComUnidade(1234.5, 'LITRO'), '1.234,5 L');
  assert.equal(quantidadeComUnidade(40, 'UNIDADE'), '40 un.');
  assert.equal(quantidadeComUnidade(0, 'KG'), '0 kg');
  assert.equal(inteiroLegivel(1200), '1.200');
});
