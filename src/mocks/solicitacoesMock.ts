import { fetchComOperadores } from './operadoresMock';
import type { Contexto, ErroCampo, LoginResponse, Page } from '../types/api';
import type { PontoPublicoDetalheResponse } from '../types/consultaPublica';
import type { EnderecoResponse } from '../types/morador';
import type { ItemSolicitacao, ItemSolicitacaoRequest, SolicitacaoCorrecaoRequest, SolicitacaoRequest,
  SolicitacaoResponse } from '../types/solicitacao';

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
let preparar: Promise<void> | undefined;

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

export const fetchComSolicitacoes: typeof fetch = async (input, init) => {
  const url = new URL(String(input));
  const metodo = init?.method ?? 'GET';
  const raiz = '/api/v1/solicitacoes';
  const rota = url.pathname.match(/^\/api\/v1\/solicitacoes\/(\d+)(\/dados)?$/);
  const rotaEndereco = url.pathname.match(/^\/api\/v1\/moradores\/(\d+)\/enderecos$/);
  if (url.pathname.startsWith('/api/v1/publico/') || url.pathname === raiz || rota) {
    await (preparar ??= prepararPontos(url));
  }

  if (url.pathname !== raiz && !rota && !rotaEndereco) return fetchComOperadores(input, init);

  const sessao = await fetchComOperadores(new URL('/api/v1/contexto', url).toString(), { headers: init?.headers });
  if (!sessao.ok) return sessao;
  const contexto: Contexto = await sessao.json();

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

  const registro = rota ? solicitacoes.get(Number(rota[1])) : undefined;
  if (rota && !rota[2] && metodo === 'GET') {
    if (!registro) return naoEncontrada();
    const permitido = contexto.tipo === 'ADMINISTRADOR'
      || (contexto.tipo === 'MORADOR' && contexto.id === registro.moradorId)
      || (contexto.tipo === 'OPERADOR' && contexto.pontoIds.includes(registro.pontoId));
    return permitido ? json(registro) : naoEncontrada();
  }

  if (contexto.tipo !== 'MORADOR' || contexto.id === null) {
    return erro(403, 'ACESSO_NEGADO', 'Seu perfil não permite esta operação.');
  }

  if (url.pathname === raiz && metodo === 'POST') {
    const request = JSON.parse(String(init?.body ?? '{}')) as SolicitacaoRequest;
    const dados = await validarDados(url, contexto.id, request.pontoId, request.enderecoId, request.itens);
    if (dados instanceof Response) return dados;

    const id = solicitacoes.size + 1;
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

  if (rota?.[2] && metodo === 'PUT') {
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