import type { Contexto, ErroCampo, LoginResponse, Page } from '../types/api';
import type { PontoRequest, PontoResponse } from '../types/ponto';

const token = 'token-admin-mock';

const contexto: Contexto = {
  tipo: 'ADMINISTRADOR',
  id: null,
  nome: 'Administrador de teste',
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

export const fetchMock: typeof fetch = async (input, init) => {
  const url = new URL(String(input));
  const metodo = init?.method ?? 'GET';

  if (metodo === 'POST' && url.pathname === '/api/v1/auth/login') {
    const { email, senha } = JSON.parse(String(init?.body ?? '{}'));

    if (email !== 'admin@example.org' || senha !== 'MockPontos123') {
      return json({
        codigo: 'CREDENCIAIS_INVALIDAS',
        mensagem: 'E-mail ou senha inválidos.',
      }, 401);
    }

    const sessao: LoginResponse = {
      token,
      tipo: 'Bearer',
      expiraEm: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      contexto,
    };

    return json(sessao);
  }

  const autorizacao = new Headers(init?.headers).get('Authorization');
  if (autorizacao !== `Bearer ${token}`) {
    return json({
      codigo: 'NAO_AUTENTICADO',
      mensagem: 'Entre com a conta administrativa de teste.',
    }, 401);
  }

  if (metodo === 'GET' && url.pathname === '/api/v1/contexto') {
    return json(contexto);
  }

  if (metodo === 'GET' && url.pathname === '/api/v1/pontos') {
    const ativo = url.searchParams.get('ativo');
    const pagina = Number(url.searchParams.get('page') ?? 0);
    const tamanho = Number(url.searchParams.get('size') ?? 20);
    const filtrados = pontos.filter(
      (ponto) => ativo === null || String(ponto.ativo) === ativo,
    );
    const inicio = pagina * tamanho;

    const resultado: Page<PontoResponse> = {
      content: filtrados.slice(inicio, inicio + tamanho),
      number: pagina,
      size: tamanho,
      totalElements: filtrados.length,
      totalPages: Math.ceil(filtrados.length / tamanho),
    };

    return json(resultado);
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