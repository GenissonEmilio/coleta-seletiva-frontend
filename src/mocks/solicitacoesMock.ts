import { responderIndicadores } from './indicadoresMock';
import { fetchComOperadores } from './operadoresMock';
import type { Contexto, ErroCampo, LoginResponse, Page } from '../types/api';
import type { PontoPublicoDetalheResponse } from '../types/consultaPublica';
import type { EnderecoResponse } from '../types/morador';
import type { ItemSolicitacao, ItemSolicitacaoRequest, SituacaoSolicitacao, SolicitacaoCorrecaoRequest,
  SolicitacaoRequest, SolicitacaoResponse, SolicitacaoResumoResponse } from '../types/solicitacao';

const enderecos: EnderecoResponse[] = [
  {
    id: 1, moradorId: 1, ativo: true, logradouro: 'Rua das Flores', numero: '200',
    semNumero: false, bairro: 'Centro', municipio: 'Aracaju', uf: 'SE',
    cep: '49000000', complemento: 'Apto 2',
  },
  {
    id: 2, moradorId: 1, ativo: true, logradouro: 'Rua do Cajueiro', numero: null,
    semNumero: true, bairro: 'São José', municipio: 'Aracaju', uf: 'SE',
    cep: '49000000', complemento: null,
  },
];

const solicitacoes = new Map<number, SolicitacaoResponse>();
const nomesPontos = new Map<number, string>();
let proximoId = 1;
let preparar: Promise<void> | undefined;

function semearSolicitacoes() {
  for (let indice = 0; indice < 13; indice += 1) {
    const id = 1001 + indice;
    const moradorId = indice === 12 ? 2 : 1;
    const pontoId = indice % 3 === 0 ? 1 : 3;
    const criadaEm = indice % 2 === 0 ? '2026-12-12T00:00:00-03:00' : '2026-12-13T00:00:00-03:00';
    const concluida = indice === 0;
    const agendadaPara = concluida ? '2026-12-12T09:00:00-03:00' : null;
    const concluidaEm = concluida ? '2026-12-12T09:30:00-03:00' : null;
    const historico: SolicitacaoResponse['historico'] = [{
      situacaoAnterior: null, situacaoNova: 'SOLICITADA', ocorridoEm: criadaEm,
      responsavelTipo: 'MORADOR', responsavelId: moradorId, motivo: null, agendamentoNovo: null,
    }];

    if (agendadaPara && concluidaEm) {
      historico.push(
        {
          situacaoAnterior: 'SOLICITADA', situacaoNova: 'AGENDADA', ocorridoEm: '2026-12-12T08:00:00-03:00',
          responsavelTipo: 'OPERADOR', responsavelId: 1, motivo: null, agendamentoNovo: agendadaPara,
        },
        {
          situacaoAnterior: 'AGENDADA', situacaoNova: 'EM_RECOLHIMENTO', ocorridoEm: agendadaPara,
          responsavelTipo: 'OPERADOR', responsavelId: 1, motivo: null, agendamentoNovo: null,
        },
        {
          situacaoAnterior: 'EM_RECOLHIMENTO', situacaoNova: 'CONCLUIDA', ocorridoEm: concluidaEm,
          responsavelTipo: 'OPERADOR', responsavelId: 1, motivo: 'Recolhimento finalizado.', agendamentoNovo: null,
        },
      );
    }

    solicitacoes.set(id, {
      id, protocolo: `CS-DEMO-${id}`, situacao: concluida ? 'CONCLUIDA' : 'SOLICITADA',
      versao: concluida ? 3 : 0, criadaEm, agendadaPara, concluidaEm, moradorId, pontoId,
      endereco: {
        enderecoId: moradorId, logradouro: 'Rua das Acácias', numero: '51', semNumero: false,
        bairro: 'Centro', municipio: 'Aracaju', uf: 'SE', cep: '49000000', complemento: 'Casa dos fundos',
      },
      observacoes: 'Endereço copiado no momento do pedido.',
      itens: [{
        materialId: 4, nomeMaterial: 'Vidro', unidade: 'KG', quantidadeEstimada: 2.5,
        quantidadeEfetiva: concluida ? 2 : null,
      }],
      historico,
    });
  }
}
semearSolicitacoes();

// FE-14: solicitações do ponto 1 já agendada e em recolhimento, com materiais nas três unidades.
function semearExecucao() {
  const itens: ItemSolicitacao[] = [
    { materialId: 2, nomeMaterial: 'Óleo vegetal', unidade: 'LITRO', quantidadeEstimada: 3, quantidadeEfetiva: null },
    { materialId: 3, nomeMaterial: 'Latas', unidade: 'UNIDADE', quantidadeEstimada: 12, quantidadeEfetiva: null },
    { materialId: 4, nomeMaterial: 'Vidro', unidade: 'KG', quantidadeEstimada: 2.5, quantidadeEfetiva: null },
  ];
  const criadaEm = '2026-12-14T08:00:00-03:00';
  const agendadaPara = '2026-12-15T09:00:00-03:00';
  const exemplos = [
    [1014, 'AGENDADA'], [1015, 'EM_RECOLHIMENTO'], [1016, 'EM_RECOLHIMENTO'],
    [1017, 'AGENDADA'], [1018, 'EM_RECOLHIMENTO'], [1019, 'AGENDADA'],
  ] as const;
  for (const [id, situacao] of exemplos) {
    const historico: SolicitacaoResponse['historico'] = [
      {
        situacaoAnterior: null, situacaoNova: 'SOLICITADA', ocorridoEm: criadaEm,
        responsavelTipo: 'MORADOR', responsavelId: 1, motivo: null, agendamentoNovo: null,
      },
      {
        situacaoAnterior: 'SOLICITADA', situacaoNova: 'AGENDADA', ocorridoEm: '2026-12-14T10:00:00-03:00',
        responsavelTipo: 'OPERADOR', responsavelId: 1, motivo: null, agendamentoNovo: agendadaPara,
      },
    ];
    if (situacao === 'EM_RECOLHIMENTO') {
      historico.push({
        situacaoAnterior: 'AGENDADA', situacaoNova: 'EM_RECOLHIMENTO', ocorridoEm: agendadaPara,
        responsavelTipo: 'OPERADOR', responsavelId: 1, motivo: null, agendamentoNovo: null,
      });
    }
    solicitacoes.set(id, {
      id, protocolo: `CS-DEMO-${id}`, situacao, versao: historico.length - 1, criadaEm, agendadaPara,
      concluidaEm: null, moradorId: 1, pontoId: 1,
      endereco: {
        enderecoId: 1, logradouro: 'Rua das Flores', numero: '200', semNumero: false,
        bairro: 'Centro', municipio: 'Aracaju', uf: 'SE', cep: '49000000', complemento: 'Apto 2',
      },
      observacoes: 'Deixar na portaria.',
      itens: itens.map((item) => ({ ...item })),
      historico,
    });
  }
  semearTentativas(solicitacoes.get(1019)!);
}

/** FE-15: CS-DEMO-1019 já tem um reagendamento e uma tentativa sem sucesso no histórico. */
function semearTentativas(registro: SolicitacaoResponse) {
  const operador = { responsavelTipo: 'OPERADOR', responsavelId: 1 } as const;
  const reagendadaPara = '2026-12-16T14:00:00-03:00';
  const novaTentativa = '2026-12-18T09:00:00-03:00';
  registro.historico.push(
    {
      ...operador, situacaoAnterior: 'AGENDADA', situacaoNova: 'AGENDADA', ocorridoEm: '2026-12-15T07:30:00-03:00',
      motivo: 'Ajuste de rota da equipe.', agendamentoNovo: reagendadaPara,
    },
    {
      ...operador, situacaoAnterior: 'AGENDADA', situacaoNova: 'EM_RECOLHIMENTO', ocorridoEm: reagendadaPara,
      motivo: null, agendamentoNovo: null,
    },
    {
      ...operador, situacaoAnterior: 'EM_RECOLHIMENTO', situacaoNova: 'AGENDADA', ocorridoEm: '2026-12-16T14:20:00-03:00',
      motivo: 'Portão fechado e ninguém atendeu o interfone.', agendamentoNovo: novaTentativa,
    },
  );
  registro.agendadaPara = novaTentativa;
  registro.versao = registro.historico.length - 1;
}
semearExecucao();

/**
 * FE-16: solicitações do ponto 3 para o painel de indicadores. Há concluídas em novembro e dezembro, com o mesmo
 * material em duas unidades (Óleo vegetal em L e em kg), além de uma recusada e uma cancelada.
 */
function semearIndicadores() {
  type Unidade = ItemSolicitacao['unidade'];
  const concluidas: [number, string, string, [number, string, Unidade, number][]][] = [
    [1030, '2026-11-08T09:00:00-03:00', '2026-11-10T11:00:00-03:00', [[1, 'Papel', 'KG', 12.5]]],
    [1031, '2026-11-18T09:00:00-03:00', '2026-11-22T10:30:00-03:00', [[1, 'Papel', 'KG', 8], [2, 'Óleo vegetal', 'LITRO', 3.25]]],
    [1032, '2026-12-02T09:00:00-03:00', '2026-12-05T15:00:00-03:00', [[3, 'Latas', 'UNIDADE', 40], [4, 'Vidro', 'KG', 15]]],
    [1033, '2026-12-06T09:00:00-03:00', '2026-12-09T14:00:00-03:00', [[2, 'Óleo vegetal', 'LITRO', 5]]],
    [1034, '2026-12-07T09:00:00-03:00', '2026-12-10T16:00:00-03:00', [[2, 'Óleo vegetal', 'KG', 2.75]]],
  ];
  const modelo = (id: number, situacao: SituacaoSolicitacao, criadaEm: string) => ({
    id, protocolo: `CS-DEMO-${id}`, situacao, versao: 1, criadaEm, agendadaPara: null, concluidaEm: null,
    moradorId: 2, pontoId: 3,
    endereco: {
      enderecoId: 2, logradouro: 'Rua das Acácias', numero: '51', semNumero: false,
      bairro: 'Centro', municipio: 'Aracaju', uf: 'SE', cep: '49000000', complemento: null,
    },
    observacoes: null,
  });
  const criacao = (criadaEm: string): SolicitacaoResponse['historico'][number] => ({
    situacaoAnterior: null, situacaoNova: 'SOLICITADA', ocorridoEm: criadaEm,
    responsavelTipo: 'MORADOR', responsavelId: 2, motivo: null, agendamentoNovo: null,
  });

  for (const [id, criadaEm, concluidaEm, itens] of concluidas) {
    solicitacoes.set(id, {
      ...modelo(id, 'CONCLUIDA', criadaEm), concluidaEm, versao: 3,
      itens: itens.map(([materialId, nomeMaterial, unidade, efetiva]) => ({
        materialId, nomeMaterial, unidade, quantidadeEstimada: efetiva, quantidadeEfetiva: efetiva,
      })),
      historico: [criacao(criadaEm), {
        situacaoAnterior: 'EM_RECOLHIMENTO', situacaoNova: 'CONCLUIDA', ocorridoEm: concluidaEm,
        responsavelTipo: 'OPERADOR', responsavelId: 1, motivo: null, agendamentoNovo: null,
      }],
    });
  }
  for (const [id, situacao, criadaEm] of [
    [1035, 'RECUSADA', '2026-11-12T09:00:00-03:00'], [1036, 'CANCELADA', '2026-12-03T09:00:00-03:00'],
  ] as const) {
    solicitacoes.set(id, {
      ...modelo(id, situacao, criadaEm),
      itens: [{ materialId: 4, nomeMaterial: 'Vidro', unidade: 'KG', quantidadeEstimada: 2, quantidadeEfetiva: null }],
      historico: [criacao(criadaEm), {
        situacaoAnterior: 'SOLICITADA', situacaoNova: situacao, ocorridoEm: criadaEm,
        responsavelTipo: 'OPERADOR', responsavelId: 1, motivo: 'Exemplo de encerramento.', agendamentoNovo: null,
      }],
    });
  }
}
semearIndicadores();

function podeConsultar(contexto: Contexto, registro: SolicitacaoResponse) {
  return contexto.tipo === 'ADMINISTRADOR'
    || (contexto.tipo === 'MORADOR' && contexto.id === registro.moradorId)
    || (contexto.tipo === 'OPERADOR' && contexto.pontoIds.includes(registro.pontoId));
}

function listarSolicitacoes(url: URL, contexto: Contexto) {
  const number = Number(url.searchParams.get('page') ?? 0);
  const size = Number(url.searchParams.get('size') ?? 20);
  const inicio = url.searchParams.get('inicio');
  const fim = url.searchParams.get('fim');
  const situacao = url.searchParams.get('situacao');
  const pontoId = url.searchParams.get('pontoId');
  const dados = [...solicitacoes.values()]
    .filter((registro) => podeConsultar(contexto, registro)
      && (!inicio || Date.parse(registro.criadaEm) >= Date.parse(inicio))
      && (!fim || Date.parse(registro.criadaEm) < Date.parse(fim))
      && (!situacao || registro.situacao === situacao)
      && (!pontoId || registro.pontoId === Number(pontoId)))
    .sort((a, b) => Date.parse(b.criadaEm) - Date.parse(a.criadaEm) || a.id - b.id);

  const content: SolicitacaoResumoResponse[] = dados.slice(number * size, (number + 1) * size)
    .map(({ id, protocolo, situacao: estado, criadaEm, agendadaPara, concluidaEm, moradorId, pontoId: ponto }) => ({
      id, protocolo, situacao: estado, criadaEm, agendadaPara, concluidaEm, moradorId, pontoId: ponto,
      nomePonto: nomesPontos.get(ponto) ?? `Ecoponto ${String(ponto).padStart(2, '0')}`,
    }));

  return json({ content, page: number, size, totalElements: dados.length, totalPages: Math.ceil(dados.length / size) });
}

function json(dados: unknown, status = 200) {
  return new Response(JSON.stringify(dados), {
    status, headers: { 'Content-Type': 'application/json' },
  });
}

function erro(status: number, codigo: string, mensagem: string, errosCampos: ErroCampo[] = []) {
  return json({ codigo, mensagem, errosCampos }, status);
}

function entradaInvalida(campo: string, mensagem: string) {
  return erro(400, 'ENTRADA_INVALIDA', 'Revise os campos informados.', [{ campo, mensagem }]);
}

function naoEncontrada() {
  return erro(404, 'REGISTRO_NAO_ENCONTRADO', 'Solicitação não encontrada.');
}

async function prepararPontos(url: URL) {
  const login = await fetchComOperadores(new URL('/api/v1/auth/login', url).toString(), {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@example.org', senha: 'MockPontos123' }),
  });
  if (!login.ok) throw new Error('Não foi possível preparar o catálogo mock.');
  const { token }: LoginResponse = await login.json();
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  // Acrescenta materiais compatíveis aos pontos usados nos cenários da FE-11.
  for (const [pontoId, materialId, limite] of [[3, 3, 10], [5, 4, 8.5], [9, 4, 8.5]]) {
    const resposta = await fetchComOperadores(new URL(`/api/v1/pontos/${pontoId}/materiais/${materialId}`, url).toString(), {
      method: 'PUT', headers, body: JSON.stringify({ limitePorSolicitacao: limite }),
    });
    if (!resposta.ok) throw new Error('Não foi possível preparar os vínculos mock.');
  }
}

async function validarDados(url: URL, moradorId: number, pontoId: number, enderecoId: number, entrada: ItemSolicitacaoRequest[]) {
  const registroEndereco = enderecos.find((item) => item.id === enderecoId && item.moradorId === moradorId && item.ativo);
  if (!registroEndereco) return entradaInvalida('enderecoId', 'Selecione um endereço ativo do seu cadastro.');

  const resposta = await fetchComOperadores(new URL(`/api/v1/publico/pontos/${pontoId}`, url).toString());
  if (!resposta.ok) return erro(409, 'PONTO_INDISPONIVEL', 'O ponto está indisponível para recolhimento.');
  const { ponto, materiais }: PontoPublicoDetalheResponse = await resposta.json();
  nomesPontos.set(ponto.id, ponto.nome);
  if (!ponto.recolhimentoDomiciliar) return erro(409, 'PONTO_INDISPONIVEL', 'O ponto não faz recolhimento domiciliar.');
  if (!Array.isArray(entrada) || !entrada.length) return entradaInvalida('itens', 'Informe pelo menos um item.');

  const utilizados = new Set<number>();
  const itens: ItemSolicitacao[] = [];
  for (const [indice, item] of entrada.entries()) {
    const campo = `itens[${indice}]`;
    if (utilizados.has(item.materialId)) return entradaInvalida(`${campo}.materialId`, 'material repetido na solicitação');
    utilizados.add(item.materialId);

    const aceito = materiais.find((material) => material.materialId === item.materialId);
    if (!aceito) return erro(409, 'MATERIAL_INCOMPATIVEL', 'O ponto não aceita o material selecionado.');

    const quantidade = item.quantidadeEstimada;
    if (!Number.isFinite(quantidade) || quantidade <= 0) {
      return entradaInvalida(`${campo}.quantidadeEstimada`, 'deve ser maior que zero');
    }
    if (aceito.unidade === 'UNIDADE' && !Number.isInteger(quantidade)) {
      return entradaInvalida(`${campo}.quantidadeEstimada`, 'deve ser inteira para UNIDADE');
    }
    if (quantidade >= 1e9 || Number(quantidade.toFixed(3)) !== quantidade) {
      return entradaInvalida(`${campo}.quantidadeEstimada`, 'deve ter no máximo 9 dígitos inteiros e 3 casas decimais');
    }
    if (aceito.limitePorSolicitacao !== null && quantidade > aceito.limitePorSolicitacao) {
      return erro(409, 'MATERIAL_INCOMPATIVEL',
        `A quantidade de ${aceito.nomeMaterial} excede o limite de ${aceito.limitePorSolicitacao} por solicitação.`);
    }

    itens.push({ ...item, nomeMaterial: aceito.nomeMaterial, unidade: aceito.unidade, quantidadeEfetiva: null });
  }

  const { id, logradouro, numero, semNumero, bairro, municipio, uf, cep, complemento } = registroEndereco;
  const endereco = { enderecoId: id, logradouro, numero, semNumero, bairro, municipio, uf, cep, complemento };
  return { endereco, itens: itens.sort((a, b) => a.nomeMaterial.localeCompare(b.nomeMaterial, 'pt-BR')) };
}

const conflitosInduzidos = new Set<number>();

function simularMudancaExterna(registro: SolicitacaoResponse) {
  if (![5, 9].includes(registro.pontoId) || conflitosInduzidos.has(registro.id)) return;
  conflitosInduzidos.add(registro.id);
  registro.versao += 1;

  if (registro.pontoId === 9) {
    registro.situacao = 'AGENDADA';
    registro.agendadaPara = new Date(Date.now() + 86400000).toISOString();
    registro.historico.push({
      situacaoAnterior: 'SOLICITADA', situacaoNova: 'AGENDADA', ocorridoEm: new Date().toISOString(),
      responsavelTipo: 'OPERADOR', responsavelId: 1, motivo: null, agendamentoNovo: registro.agendadaPara,
    });
  }
}

// FE-13: CS-DEMO-1010 (ponto 1) simula outro operador iniciando o recolhimento durante a ação.
const ID_ATENDIMENTO_CONCORRENTE = 1010;
const atendimentosConcorrentes = new Set<number>();

function simularAtendimentoConcorrente(registro: SolicitacaoResponse) {
  if (registro.id !== ID_ATENDIMENTO_CONCORRENTE || atendimentosConcorrentes.has(registro.id)) return;
  if (registro.situacao !== 'SOLICITADA') return;
  atendimentosConcorrentes.add(registro.id);

  const agendadaEm = new Date(Date.now() - 60000).toISOString();
  const iniciadaEm = new Date().toISOString();
  registro.historico.push(
    {
      situacaoAnterior: 'SOLICITADA', situacaoNova: 'AGENDADA', ocorridoEm: agendadaEm,
      responsavelTipo: 'OPERADOR', responsavelId: 2, motivo: null, agendamentoNovo: iniciadaEm,
    },
    {
      situacaoAnterior: 'AGENDADA', situacaoNova: 'EM_RECOLHIMENTO', ocorridoEm: iniciadaEm,
      responsavelTipo: 'OPERADOR', responsavelId: 2, motivo: null, agendamentoNovo: null,
    },
  );
  registro.situacao = 'EM_RECOLHIMENTO';
  registro.agendadaPara = iniciadaEm;
  registro.versao += 2;
}

// FE-14: CS-DEMO-1016 simula outro operador concluindo o recolhimento durante a conclusão.
const ID_CONCLUSAO_CONCORRENTE = 1016;
const conclusoesConcorrentes = new Set<number>();

function simularConclusaoConcorrente(registro: SolicitacaoResponse) {
  if (registro.id !== ID_CONCLUSAO_CONCORRENTE || conclusoesConcorrentes.has(registro.id)) return;
  if (registro.situacao !== 'EM_RECOLHIMENTO') return;
  conclusoesConcorrentes.add(registro.id);

  const concluidaEm = new Date().toISOString();
  registro.itens = registro.itens.map((item, indice) => ({ ...item, quantidadeEfetiva: indice === 0 ? item.quantidadeEstimada : 0 }));
  registro.historico.push({
    situacaoAnterior: 'EM_RECOLHIMENTO', situacaoNova: 'CONCLUIDA', ocorridoEm: concluidaEm,
    responsavelTipo: 'OPERADOR', responsavelId: 2, motivo: null, agendamentoNovo: null,
  });
  registro.situacao = 'CONCLUIDA';
  registro.concluidaEm = concluidaEm;
  registro.versao += 1;
}

/** Mesmas regras da API para a quantidade efetiva: não negativa, 9 inteiros e 3 casas, inteira para UNIDADE. */
function validarEfetivos(registro: SolicitacaoResponse, entrada: unknown) {
  if (!Array.isArray(entrada) || entrada.length !== registro.itens.length) {
    return entradaInvalida('itens', 'informe uma quantidade efetiva para cada material da solicitação');
  }
  const efetivos = new Map<number, number>();
  for (const [indice, item] of (entrada as { materialId?: unknown; quantidadeEfetiva?: unknown }[]).entries()) {
    const campo = `itens[${indice}].quantidadeEfetiva`;
    const copiado = registro.itens.find((atual) => atual.materialId === item.materialId);
    if (!copiado || efetivos.has(copiado.materialId)) {
      return entradaInvalida(`itens[${indice}].materialId`, 'material ausente ou repetido na solicitação');
    }
    const quantidade = item.quantidadeEfetiva;
    if (typeof quantidade !== 'number' || !Number.isFinite(quantidade) || quantidade < 0) {
      return entradaInvalida(campo, 'deve ser maior ou igual a zero');
    }
    if (copiado.unidade === 'UNIDADE' && !Number.isInteger(quantidade)) return entradaInvalida(campo, 'deve ser inteira para UNIDADE');
    if (quantidade >= 1e9 || Number(quantidade.toFixed(3)) !== quantidade) {
      return entradaInvalida(campo, 'deve ter no máximo 9 dígitos inteiros e 3 casas decimais');
    }
    efetivos.set(copiado.materialId, quantidade);
  }
  if (![...efetivos.values()].some((quantidade) => quantidade > 0)) {
    return entradaInvalida('itens', 'ao menos uma quantidade efetiva deve ser positiva');
  }
  return efetivos;
}

type AcaoMock = 'agendamento' | 'recusa' | 'cancelamento' | 'inicio' | 'conclusao' | 'reagendamento' | 'tentativa-sem-sucesso';
const destinoDaAcao: Record<AcaoMock, SituacaoSolicitacao> = {
  agendamento: 'AGENDADA', recusa: 'RECUSADA', cancelamento: 'CANCELADA', inicio: 'EM_RECOLHIMENTO', conclusao: 'CONCLUIDA',
  reagendamento: 'AGENDADA', 'tentativa-sem-sucesso': 'AGENDADA',
};
const origensDaAcao: Record<AcaoMock, SituacaoSolicitacao[]> = {
  agendamento: ['SOLICITADA'], recusa: ['SOLICITADA'], cancelamento: ['SOLICITADA', 'AGENDADA'],
  inicio: ['AGENDADA'], conclusao: ['EM_RECOLHIMENTO'], reagendamento: ['AGENDADA'], 'tentativa-sem-sucesso': ['EM_RECOLHIMENTO'],
};

/** Data com fuso e futura, como na API. Devolve o instante em UTC ou a resposta de erro. */
function validarHorario(entrada: unknown): string | Response {
  const texto = typeof entrada === 'string' ? entrada : '';
  if (!/(Z|[+-]\d{2}:\d{2})$/.test(texto) || Number.isNaN(Date.parse(texto))) {
    return entradaInvalida('agendadaPara', 'informe data e hora com fuso horário');
  }
  if (Date.parse(texto) <= Date.now()) return entradaInvalida('agendadaPara', 'deve ser uma data e hora futuras');
  return new Date(Date.parse(texto)).toISOString();
}

/** Mesma ordem de respostas da API-12: 403, 404, 400 por campo e 409 de versão ou transição. */
function executarAcao(acao: AcaoMock, id: number, contexto: Contexto, corpo: RequestInit['body']) {
  if (acao === 'cancelamento' ? contexto.tipo === 'ADMINISTRADOR' : contexto.tipo !== 'OPERADOR') {
    return erro(403, 'ACESSO_NEGADO', acao === 'cancelamento'
      ? 'Cancelamento permitido ao morador dono ou ao operador do ponto.'
      : 'Operação permitida apenas ao operador do ponto.');
  }
  const registro = solicitacoes.get(id);
  if (!registro || !podeConsultar(contexto, registro)) return naoEncontrada();

  const request = JSON.parse(String(corpo ?? '{}')) as { versao?: unknown; agendadaPara?: unknown; motivo?: unknown; itens?: unknown };
  if (typeof request.versao !== 'number' || !Number.isSafeInteger(request.versao) || request.versao < 0) {
    return entradaInvalida('versao', 'deve ser um inteiro não negativo');
  }

  let agendamentoNovo: string | null = null;
  let motivo: string | null = null;
  let efetivos: Map<number, number> | undefined;
  if (acao === 'inicio') {
    // Só a versão: nada mais a validar.
  } else if (acao === 'conclusao') {
    const validacao = validarEfetivos(registro, request.itens);
    if (validacao instanceof Response) return validacao;
    efetivos = validacao;
  } else if (acao === 'agendamento') {
    const horario = validarHorario(request.agendadaPara);
    if (horario instanceof Response) return horario;
    agendamentoNovo = horario;
  } else if (acao === 'reagendamento' || acao === 'tentativa-sem-sucesso') {
    motivo = typeof request.motivo === 'string' ? request.motivo.trim() : '';
    if (!motivo) return entradaInvalida('motivo', 'não deve estar em branco');
    const horario = validarHorario(request.agendadaPara);
    if (horario instanceof Response) return horario;
    agendamentoNovo = horario;
  } else {
    motivo = typeof request.motivo === 'string' ? request.motivo.trim() : '';
    if (!motivo) return entradaInvalida('motivo', 'não deve estar em branco');
  }

  simularAtendimentoConcorrente(registro);
  simularConclusaoConcorrente(registro);
  if (registro.versao !== request.versao) {
    return erro(409, 'CONFLITO_VERSAO', 'A solicitação foi alterada por outra operação. Recarregue e tente novamente.');
  }
  if (!origensDaAcao[acao].includes(registro.situacao)) {
    return erro(409, 'TRANSICAO_INVALIDA', 'A ação não é permitida na situação atual da solicitação.');
  }

  registro.historico.push({
    situacaoAnterior: registro.situacao, situacaoNova: destinoDaAcao[acao], ocorridoEm: new Date().toISOString(),
    responsavelTipo: contexto.tipo === 'OPERADOR' ? 'OPERADOR' : 'MORADOR', responsavelId: contexto.id,
    motivo, agendamentoNovo,
  });
  registro.situacao = destinoDaAcao[acao];
  if (agendamentoNovo) registro.agendadaPara = agendamentoNovo;
  if (efetivos) {
    registro.itens = registro.itens.map((item) => ({ ...item, quantidadeEfetiva: efetivos.get(item.materialId) ?? 0 }));
    registro.concluidaEm = registro.historico[registro.historico.length - 1].ocorridoEm;
  }
  registro.versao += 1;
  return json(registro);
}

export const fetchComSolicitacoes: typeof fetch = async (input, init) => {
  const url = new URL(String(input));
  const metodo = init?.method ?? 'GET';
  const raiz = '/api/v1/solicitacoes';
  const rota = url.pathname.match(/^\/api\/v1\/solicitacoes\/(\d+)(\/dados|\/historico)?$/);
  const rotaEndereco = url.pathname.match(/^\/api\/v1\/moradores\/(\d+)\/enderecos$/);
  const rotaIndicadores = url.pathname.match(/^\/api\/v1\/indicadores\/(solicitacoes|recolhimentos)$/);
  const rotaAcao = url.pathname.match(/^\/api\/v1\/solicitacoes\/(\d+)\/(agendamento|recusa|cancelamento|inicio|conclusao|reagendamento|tentativa-sem-sucesso)$/);
  if (url.pathname.startsWith('/api/v1/publico/') || url.pathname === raiz || rota) {
    await (preparar ??= prepararPontos(url));
  }

  if (url.pathname !== raiz && !rota && !rotaEndereco && !rotaAcao && !rotaIndicadores) return fetchComOperadores(input, init);

  const sessao = await fetchComOperadores(new URL('/api/v1/contexto', url).toString(), { headers: init?.headers });
  if (!sessao.ok) return sessao;
  const contexto: Contexto = await sessao.json();

  if (rotaIndicadores && metodo === 'GET') {
    const resposta = responderIndicadores(rotaIndicadores[1] as 'solicitacoes' | 'recolhimentos', url.searchParams, contexto, [...solicitacoes.values()]);
    return json(resposta.corpo, resposta.status);
  }

  if (rotaAcao && metodo === 'POST') {
    return executarAcao(rotaAcao[2] as AcaoMock, Number(rotaAcao[1]), contexto, init?.body);
  }

  if (rotaEndereco && metodo === 'GET' && contexto.tipo === 'MORADOR' && contexto.id === Number(rotaEndereco[1])) {
    const number = Number(url.searchParams.get('page') ?? 0);
    const size = Number(url.searchParams.get('size') ?? 20);
    const dados = enderecos.filter((item) => item.moradorId === contexto.id);
    const pagina: Page<EnderecoResponse> = {
      content: dados.slice(number * size, (number + 1) * size), number, size,
      totalElements: dados.length, totalPages: Math.ceil(dados.length / size),
    };
    return json(pagina);
  }
  if (rotaEndereco) return fetchComOperadores(input, init);

  if (url.pathname === raiz && metodo === 'GET') return listarSolicitacoes(url, contexto);

  const registro = rota ? solicitacoes.get(Number(rota[1])) : undefined;
  if (rota && rota[2] !== '/dados' && metodo === 'GET') {
    if (!registro || !podeConsultar(contexto, registro)) return naoEncontrada();
    return json(rota[2] === '/historico' ? registro.historico : registro);
  }

  if (contexto.tipo !== 'MORADOR' || contexto.id === null) {
    return erro(403, 'ACESSO_NEGADO', 'Seu perfil não permite esta operação.');
  }

  if (url.pathname === raiz && metodo === 'POST') {
    const request = JSON.parse(String(init?.body ?? '{}')) as SolicitacaoRequest;
    const dados = await validarDados(url, contexto.id, request.pontoId, request.enderecoId, request.itens);
    if (dados instanceof Response) return dados;

    const id = proximoId++;
    const criadaEm = new Date().toISOString();
    const novo: SolicitacaoResponse = {
      ...dados, id, protocolo: `CS-MOCK-${String(id).padStart(4, '0')}`,
      situacao: 'SOLICITADA', versao: 0, criadaEm, agendadaPara: null, concluidaEm: null,
      pontoId: request.pontoId, moradorId: contexto.id, observacoes: request.observacoes ?? null,
      historico: [{
        situacaoAnterior: null, situacaoNova: 'SOLICITADA', ocorridoEm: criadaEm,
        responsavelTipo: 'MORADOR', responsavelId: contexto.id, motivo: null, agendamentoNovo: null,
      }],
    };
    solicitacoes.set(id, novo);
    return json(novo, 201);
  }

  if (rota?.[2] === '/dados' && metodo === 'PUT') {
    if (!registro || registro.moradorId !== contexto.id) return naoEncontrada();

    const request = JSON.parse(String(init?.body ?? '{}')) as SolicitacaoCorrecaoRequest;
    simularMudancaExterna(registro);
    if (registro.versao !== request.versao) {
      return erro(409, 'CONFLITO_VERSAO', 'A solicitação foi alterada por outra operação. Recarregue e tente novamente.');
    }
    if (registro.situacao !== 'SOLICITADA') {
      return erro(409, 'TRANSICAO_INVALIDA', 'Itens e endereço só podem ser corrigidos antes do agendamento.');
    }

    const dados = await validarDados(url, contexto.id, registro.pontoId, request.enderecoId, request.itens);
    if (dados instanceof Response) return dados;
    const atual = solicitacoes.get(registro.id);
    if (!atual || atual.versao !== request.versao) {
      return erro(409, 'CONFLITO_VERSAO', 'A solicitação foi alterada por outra operação. Recarregue e tente novamente.');
    }

    const atualizado: SolicitacaoResponse = {
      ...atual, ...dados, versao: atual.versao + 1, historico: [...atual.historico, {
        situacaoAnterior: 'SOLICITADA', situacaoNova: 'SOLICITADA', ocorridoEm: new Date().toISOString(),
        responsavelTipo: 'MORADOR', responsavelId: contexto.id,
        motivo: `Endereço anterior: ${atual.endereco.logradouro}. Itens anteriores: ${atual.itens.map((item) => `${item.nomeMaterial} ${item.quantidadeEstimada}`).join(', ')}.`,
        agendamentoNovo: null,
      }],
    };
    solicitacoes.set(atualizado.id, atualizado);
    return json(atualizado);
  }

  return naoEncontrada();
};