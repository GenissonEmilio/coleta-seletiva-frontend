import type { Contexto, ErroCampo, LoginResponse, Page } from '../types/api';
import type { PontoPublicoDetalheResponse, PontoPublicoResponse } from '../types/consultaPublica';
import type { MaterialResponse, UnidadeMaterial } from '../types/material';
import type { PontoRequest, PontoResponse } from '../types/ponto';
import type { PontoMaterialRequest, PontoMaterialResponse } from '../types/pontoMaterial';

const token = 'token-admin-mock';

const contexto: Contexto = {
  tipo: 'ADMINISTRADOR',
  id: null,
  nome: 'Administrador de teste',
  pontoIds: [],
};

const tokenMorador = 'token-morador-mock';
const contextoMorador: Contexto = {
  tipo: 'MORADOR',
  id: 1,
  nome: 'Moradora de teste',
  pontoIds: [],
};

const pontos: PontoResponse[] = Array.from({ length: 18 }, (_, indice) => ({
  id: indice + 1,
  nome: `Ecoponto ${String(indice + 1).padStart(2, '0')}`,
  logradouro: 'Rua do Ipê',
  numero: String(100 + indice),
  semNumero: false,
  bairro: indice % 2 === 0 ? 'Centro' : 'São José',
  municipio: 'Aracaju',
  uf: 'SE',
  cep: '49000000',
  complemento: null,
  contato: 'ecoponto@example.org',
  horarios: 'Seg a sex, 8h às 17h',
  recolhimentoDomiciliar: indice % 2 === 0,
  ativo: indice % 3 !== 0,
}));

const catalogo = [
  ['Papel', 'KG'], ['Óleo vegetal', 'LITRO'], ['Latas', 'UNIDADE'],
  ['Vidro', 'KG'], ['Papelão', 'KG'], ['PET', 'KG'], ['Alumínio', 'KG'],
  ['Pilhas', 'UNIDADE'], ['Livros', 'UNIDADE'], ['Tecidos', 'KG'],
  ['Garrafas', 'UNIDADE'], ['Embalagens', 'UNIDADE'], ['Plástico antigo', 'KG'],
] as const;

const materiais: MaterialResponse[] = catalogo.map(([nome, unidade], indice) => ({
  id: indice + 1,
  nome,
  unidade,
  ativo: nome !== 'Plástico antigo',
  descricao: null,
  orientacaoPreparo: nome === 'Vidro' ? 'Lave as embalagens e separe por cor.' : null,
}));

const vinculos: PontoMaterialResponse[] = [
  ...materiais.slice(0, 11).map((material) => criarVinculo(1, material, {
    observacoes: null, limitePorSolicitacao: null,
  })),
  criarVinculo(2, materiais[0], { observacoes: 'Somente papel limpo.', limitePorSolicitacao: 5 }),
  criarVinculo(2, materiais[2], { observacoes: null, limitePorSolicitacao: 10 }),
  criarVinculo(3, materiais[3], { observacoes: 'Somente embalagens.', limitePorSolicitacao: 8.5 }),
];

function criarVinculo(pontoId: number, material: MaterialResponse, request: PontoMaterialRequest): PontoMaterialResponse {
  return {
    ...request,
    pontoId,
    materialId: material.id,
    nomeMaterial: material.nome,
    unidade: material.unidade,
    orientacaoPreparo: material.orientacaoPreparo,
  };
}

function paginar<T>(dados: T[], url: URL): Page<T> {
  const number = Number(url.searchParams.get('page') ?? 0);
  const size = Number(url.searchParams.get('size') ?? 20);
  const inicio = number * size;
  return {
    content: dados.slice(inicio, inicio + size),
    number,
    size,
    totalElements: dados.length,
    totalPages: Math.ceil(dados.length / size),
  };
}

function json(dados: unknown, status = 200) {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function validarPonto(ponto: PontoRequest): ErroCampo[] {
  const erros: ErroCampo[] = [];
  const obrigatorios = [
    ['nome', 'Informe o nome.'],
    ['logradouro', 'Informe o logradouro.'],
    ['bairro', 'Informe o bairro.'],
    ['municipio', 'Informe o município.'],
  ] as const;

  for (const [campo, mensagem] of obrigatorios) {
    if (!ponto[campo]?.trim()) erros.push({ campo, mensagem });
  }

  if (!ponto.semNumero && !ponto.numero?.trim()) {
    erros.push({ campo: 'numero', mensagem: 'Informe o número ou marque Sem número.' });
  }
  if (ponto.semNumero && ponto.numero?.trim()) {
    erros.push({ campo: 'numero', mensagem: 'Deixe o número vazio ao marcar Sem número.' });
  }
  if (!/^[A-Z]{2}$/i.test(ponto.uf)) erros.push({ campo: 'uf', mensagem: 'Informe uma UF com duas letras.' });
  if (!/^\d{8}$/.test(ponto.cep)) erros.push({ campo: 'cep', mensagem: 'Informe um CEP com oito dígitos.' });
  if (typeof ponto.recolhimentoDomiciliar !== 'boolean') {
    erros.push({ campo: 'recolhimentoDomiciliar', mensagem: 'Informe a disponibilidade de recolhimento.' });
  }

  return erros;
}

function validarLimite(limite: number | null, unidade: UnidadeMaterial) {
  if (limite === null) return '';
  if (!Number.isFinite(limite) || limite <= 0) return 'deve ser maior que zero';
  if (unidade === 'UNIDADE' && !Number.isInteger(limite)) return 'deve ser inteira para UNIDADE';
  if (limite >= 1e9 || Number(limite.toFixed(3)) !== limite) {
    return 'deve ter no máximo 9 dígitos inteiros e 3 casas decimais';
  }
  return '';
}

function responderVinculos(url: URL, metodo: string, body: RequestInit['body']) {
  const rota = url.pathname.match(/^\/api\/v1\/pontos\/(\d+)\/materiais(?:\/(\d+))?$/);
  if (!rota) return;

  const pontoId = Number(rota[1]);
  if (!pontos.some((ponto) => ponto.id === pontoId)) {
    return json({ codigo: 'REGISTRO_NAO_ENCONTRADO', mensagem: 'Ponto não encontrado.' }, 404);
  }

  if (metodo === 'GET' && !rota[2]) {
    const aceitos = vinculos.filter((vinculo) => vinculo.pontoId === pontoId)
      .sort((a, b) => a.nomeMaterial.localeCompare(b.nomeMaterial, 'pt-BR'));
    return json(paginar(aceitos, url));
  }

  const materialId = Number(rota[2]);
  const indice = vinculos.findIndex((item) => item.pontoId === pontoId && item.materialId === materialId);

  if (metodo === 'PUT' && rota[2]) {
    const material = materiais.find((item) => item.id === materialId);
    if (!material) return json({ codigo: 'REGISTRO_NAO_ENCONTRADO', mensagem: 'Material não encontrado.' }, 404);

    const corpo = JSON.parse(String(body ?? '{}')) as Partial<PontoMaterialRequest>;
    const request = {
      observacoes: corpo.observacoes ?? null,
      limitePorSolicitacao: corpo.limitePorSolicitacao ?? null,
    };
    const erro = validarLimite(request.limitePorSolicitacao, material.unidade);
    if (erro) {
      return json({
        codigo: 'ENTRADA_INVALIDA',
        mensagem: 'Revise os campos informados.',
        errosCampos: [{ campo: 'limitePorSolicitacao', mensagem: erro }],
      }, 400);
    }
    if (indice === -1 && !material.ativo) {
      return json({
        codigo: 'MATERIAL_INCOMPATIVEL',
        mensagem: 'Material inativo não pode ser vinculado a um ponto.',
      }, 409);
    }

    const salvo = criarVinculo(pontoId, material, request);
    if (indice === -1) {
      vinculos.push(salvo);
      return json(salvo, 201);
    }

    vinculos[indice] = salvo;
    return json(salvo);
  }

  if (metodo === 'DELETE' && rota[2]) {
    if (indice === -1) {
      return json({ codigo: 'REGISTRO_NAO_ENCONTRADO', mensagem: 'Vínculo não encontrado.' }, 404);
    }
    if (pontoId === 2 && materialId === 1) {
      return json({
        codigo: 'PONTO_COM_SOLICITACOES_ABERTAS',
        mensagem: 'Solicitações abertas afetadas por esta alteração: 1.',
      }, 409);
    }

    vinculos.splice(indice, 1);
    return new Response(null, { status: 204 });
  }
}

function converterPontoPublico(ponto: PontoResponse): PontoPublicoResponse {
  const { id, nome, logradouro, numero, semNumero, bairro, municipio, uf, cep, complemento,
    contato, horarios, recolhimentoDomiciliar } = ponto;

  return { id, nome, logradouro, numero, semNumero, bairro, municipio, uf, cep, complemento,
    contato, horarios, recolhimentoDomiciliar };
}

function paginaPublica<T>(dados: T[], url: URL) {
  const { number, ...pagina } = paginar(dados, url);
  return json({ ...pagina, page: number });
}

function responderConsultaPublica(url: URL) {
  const ativos = materiais.filter((material) => material.ativo);
  if (url.pathname === '/api/v1/publico/materiais') {
    return paginaPublica(ativos.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), url);
  }

  const idsAtivos = new Set(ativos.map((material) => material.id));
  if (url.pathname === '/api/v1/publico/pontos') {
    const nome = url.searchParams.get('nome')?.trim().toLowerCase();
    const municipio = url.searchParams.get('municipio')?.trim().toLowerCase();
    const bairro = url.searchParams.get('bairro')?.trim().toLowerCase();
    const materialId = url.searchParams.get('materialId');
    const pontosComMaterial = materialId === null ? null : new Set(vinculos
      .filter((vinculo) => vinculo.materialId === Number(materialId) && idsAtivos.has(vinculo.materialId))
      .map((vinculo) => vinculo.pontoId));

    const resultados = pontos.filter((ponto) => ponto.ativo
      && (!nome || ponto.nome.toLowerCase().includes(nome))
      && (!municipio || ponto.municipio.toLowerCase() === municipio)
      && (!bairro || ponto.bairro.toLowerCase() === bairro)
      && (pontosComMaterial === null || pontosComMaterial.has(ponto.id)))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR') || a.id - b.id)
      .map(converterPontoPublico);

    return paginaPublica(resultados, url);
  }

  const rota = url.pathname.match(/^\/api\/v1\/publico\/pontos\/(\d+)$/);
  if (!rota) return;
  const ponto = pontos.find((item) => item.id === Number(rota[1]) && item.ativo);
  if (!ponto) {
    return json({ codigo: 'REGISTRO_NAO_ENCONTRADO', mensagem: 'Ponto de coleta não encontrado.' }, 404);
  }

  const detalhe: PontoPublicoDetalheResponse = {
    ponto: converterPontoPublico(ponto),
    materiais: vinculos.filter((vinculo) => vinculo.pontoId === ponto.id && idsAtivos.has(vinculo.materialId))
      .sort((a, b) => a.nomeMaterial.localeCompare(b.nomeMaterial, 'pt-BR')),
  };
  return json(detalhe);
}

export const fetchMock: typeof fetch = async (input, init) => {
  const url = new URL(String(input));
  const metodo = init?.method ?? 'GET';

  if (metodo === 'GET' && url.pathname.startsWith('/api/v1/publico/')) {
    const respostaPublica = responderConsultaPublica(url);
    if (respostaPublica) return respostaPublica;
  }

  if (metodo === 'POST' && url.pathname === '/api/v1/auth/login') {
    const { email, senha } = JSON.parse(String(init?.body ?? '{}'));
    const morador = email === 'morador@example.org';

    if ((!morador && email !== 'admin@example.org') || senha !== 'MockPontos123') {
      return json({
        codigo: 'CREDENCIAIS_INVALIDAS',
        mensagem: 'E-mail ou senha inválidos.',
      }, 401);
    }

    const sessao: LoginResponse = {
      token: morador ? tokenMorador : token,
      tipo: 'Bearer',
      expiraEm: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      contexto: morador ? contextoMorador : contexto,
    };

    return json(sessao);
  }

  const autorizacao = new Headers(init?.headers).get('Authorization');
  if (autorizacao === `Bearer ${tokenMorador}`) {
    if (metodo === 'GET' && url.pathname === '/api/v1/contexto') return json(contextoMorador);
    return json({ codigo: 'ACESSO_NEGADO', mensagem: 'Seu perfil não permite esta operação.' }, 403);
  }
  if (autorizacao !== `Bearer ${token}`) {
    return json({
      codigo: 'NAO_AUTENTICADO',
      mensagem: 'Entre com a conta administrativa de teste.',
    }, 401);
  }

  if (metodo === 'GET' && url.pathname === '/api/v1/contexto') {
    return json(contexto);
  }

  if (metodo === 'GET' && url.pathname === '/api/v1/materiais') {
    const ativo = url.searchParams.get('ativo');
    const filtrados = materiais.filter((material) => ativo === null || String(material.ativo) === ativo)
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    return json(paginar(filtrados, url));
  }

  const respostaVinculo = responderVinculos(url, metodo, init?.body);
  if (respostaVinculo) return respostaVinculo;

  if (metodo === 'GET' && url.pathname === '/api/v1/pontos') {
    const ativo = url.searchParams.get('ativo');
    const filtrados = pontos.filter((ponto) => ativo === null || String(ponto.ativo) === ativo);
    return json(paginar(filtrados, url));
  }

  const rotaPonto = url.pathname.match(/^\/api\/v1\/pontos\/(\d+)(\/situacao)?$/);
  const id = rotaPonto ? Number(rotaPonto[1]) : null;
  const indice = id === null ? -1 : pontos.findIndex((ponto) => ponto.id === id);

  if (rotaPonto && indice === -1) {
    return json({
      codigo: 'RECURSO_NAO_ENCONTRADO',
      mensagem: 'Ponto de coleta não encontrado.',
    }, 404);
  }

  if (rotaPonto && !rotaPonto[2] && metodo === 'GET') {
    return json(pontos[indice]);
  }

  const cadastro = metodo === 'POST' && url.pathname === '/api/v1/pontos';
  const edicao = metodo === 'PUT' && rotaPonto && !rotaPonto[2];

  if (cadastro || edicao) {
    const request: PontoRequest = JSON.parse(String(init?.body ?? '{}'));
    const errosCampos = validarPonto(request);
    if (errosCampos.length) {
      return json({
        codigo: 'ENTRADA_INVALIDA',
        mensagem: 'Revise os campos informados.',
        errosCampos,
      }, 400);
    }

    if (cadastro) {
      const ponto = { ...request, id: pontos.length + 1, ativo: true };
      pontos.push(ponto);
      return json(ponto, 201);
    }

    const atual = pontos[indice];
    const ponto = { ...request, id: atual.id, ativo: atual.ativo };
    pontos[indice] = ponto;
    return json(ponto);
  }

  if (rotaPonto?.[2] && metodo === 'PATCH') {
    const { ativo } = JSON.parse(String(init?.body ?? '{}'));
    if (typeof ativo !== 'boolean') {
      return json({ codigo: 'ENTRADA_INVALIDA', mensagem: 'Informe a situação do ponto.' }, 400);
    }

    const atual = pontos[indice];
    // O Ecoponto 02 representa um ponto com uma solicitação aberta.
    if (atual.id === 2 && atual.ativo && !ativo) {
      return json({
        codigo: 'PONTO_COM_SOLICITACOES_ABERTAS',
        mensagem: 'Solicitações abertas afetadas por esta alteração: 1.',
      }, 409);
    }

    const ponto = { ...atual, ativo };
    pontos[indice] = ponto;
    return json(ponto);
  }

  return json({
    codigo: 'ROTA_MOCK_NAO_DISPONIVEL',
    mensagem: 'Esta rota ainda não está simulada.',
  }, 404);
};