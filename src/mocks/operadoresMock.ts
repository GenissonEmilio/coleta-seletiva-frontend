import { fetchMock } from './apiMock';
import type { Contexto, ErroCampo, LoginResponse, Page } from '../types/api';
import type { OperadorRequest, OperadorResponse, PontoVinculado } from '../types/operador';

const operadorInicialId = 1;
const tokenOperador = 'token-operador-mock';

const operadores: OperadorResponse[] = [
  {
    id: operadorInicialId,
    nome: 'Ana Operadora',
    email: 'operadora@example.org',
    ativo: true,
    pontos: [{ id: 1, nome: 'Ecoponto 01' }],
  },
  ...Array.from({ length: 11 }, (_, indice) => ({
    id: indice + 2,
    nome: `Operador de teste ${String(indice + 1).padStart(2, '0')}`,
    email: `operador${indice + 1}@example.org`,
    ativo: true,
    pontos: [],
  })),
];

function json(dados: unknown, status = 200) {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function acessoNegado() {
  return json({ codigo: 'ACESSO_NEGADO', mensagem: 'Seu perfil não permite esta operação.' }, 403);
}

function contextoOperador(): Contexto {
  const operador = operadores[0];
  return {
    tipo: 'OPERADOR',
    id: operador.id,
    nome: operador.nome,
    pontoIds: operador.pontos.map((ponto) => ponto.id),
  };
}

function salvarOperador(body: RequestInit['body'], atual?: OperadorResponse) {
  const entrada = JSON.parse(String(body ?? '{}')) as Partial<OperadorRequest>;
  const nome = entrada.nome?.trim() ?? '';
  const email = entrada.email?.trim().toLowerCase() ?? '';
  const errosCampos: ErroCampo[] = [];

  if (!nome || nome.length > 120) errosCampos.push({ campo: 'nome', mensagem: 'Informe um nome com até 120 caracteres.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    errosCampos.push({ campo: 'email', mensagem: 'Informe um e-mail válido com até 160 caracteres.' });
  }
  if (errosCampos.length) {
    return json({ codigo: 'ENTRADA_INVALIDA', mensagem: 'Revise os campos informados.', errosCampos }, 400);
  }
  if (operadores.some((operador) => operador.email === email && operador.id !== atual?.id)) {
    return json({ codigo: 'DUPLICIDADE', mensagem: 'Já existe um operador com este e-mail.' }, 409);
  }

  if (atual) {
    atual.nome = nome;
    atual.email = email;
    return json(atual);
  }

  const novo = { id: operadores.length + 1, nome, email, ativo: true, pontos: [] };
  operadores.push(novo);
  return json(novo, 201);
}

export const fetchComOperadores: typeof fetch = async (input, init) => {
  const url = new URL(String(input));
  const metodo = init?.method ?? 'GET';
  const headers = new Headers(init?.headers);
  const comoOperador = headers.get('Authorization') === `Bearer ${tokenOperador}`;

  if (metodo === 'POST' && url.pathname === '/api/v1/auth/login') {
    const { email, senha } = JSON.parse(String(init?.body ?? '{}'));
    if (typeof email === 'string' && email.trim().toLowerCase() === operadores[0].email) {
      if (senha !== 'MockPontos123') {
        return json({ codigo: 'CREDENCIAIS_INVALIDAS', mensagem: 'E-mail ou senha inválidos.' }, 401);
      }
      const sessao: LoginResponse = {
        token: tokenOperador,
        tipo: 'Bearer',
        expiraEm: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        contexto: contextoOperador(),
      };
      return json(sessao);
    }
  }

  if (comoOperador && metodo === 'GET' && url.pathname === '/api/v1/contexto') {
    return json(contextoOperador());
  }

  const raiz = '/api/v1/operadores';
  const rota = url.pathname.match(/^\/api\/v1\/operadores\/(\d+)(?:\/pontos\/(\d+))?$/);
  if (url.pathname !== raiz && !rota) return fetchMock(input, init);

  if (comoOperador) {
    if (metodo === 'GET' && rota && !rota[2] && Number(rota[1]) === operadorInicialId) {
      return json(operadores[0]);
    }
    return acessoNegado();
  }

  const sessao = await fetchMock(new URL('/api/v1/contexto', url).toString(), { headers });
  if (!sessao.ok) return sessao;
  const contexto: Contexto = await sessao.json();
  if (contexto.tipo !== 'ADMINISTRADOR') return acessoNegado();

  if (url.pathname === raiz && metodo === 'GET') {
    const number = Number(url.searchParams.get('page') ?? 0);
    const size = Number(url.searchParams.get('size') ?? 20);
    const ordenados = [...operadores].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    const pagina: Page<OperadorResponse> = {
      content: ordenados.slice(number * size, (number + 1) * size),
      number,
      size,
      totalElements: ordenados.length,
      totalPages: Math.ceil(ordenados.length / size),
    };
    return json(pagina);
  }

  if (url.pathname === raiz && metodo === 'POST') return salvarOperador(init?.body);
  if (!rota) return json({ codigo: 'REGISTRO_NAO_ENCONTRADO', mensagem: 'Rota não encontrada.' }, 404);

  const operador = operadores.find((item) => item.id === Number(rota[1]));
  if (!operador) return json({ codigo: 'REGISTRO_NAO_ENCONTRADO', mensagem: 'Operador não encontrado.' }, 404);
  if (!rota[2] && metodo === 'GET') return json(operador);
  if (!rota[2] && metodo === 'PUT') return salvarOperador(init?.body, operador);

  if (rota[2] && metodo === 'PUT') {
    const pontoId = Number(rota[2]);
    if (operador.pontos.some((ponto) => ponto.id === pontoId)) return json(operador);

    const resposta = await fetchMock(new URL(`/api/v1/pontos/${pontoId}`, url).toString(), { headers });
    if (!resposta.ok) return resposta;
    const { id, nome }: PontoVinculado = await resposta.json();
    // Relê o vínculo após a consulta para que dois PUT concorrentes mantenham um único ponto.
    if (operador.pontos.some((ponto) => ponto.id === id)) return json(operador);
    operador.pontos = [...operador.pontos, { id, nome }].sort((a, b) => a.id - b.id);
    return json(operador, 201);
  }

  if (rota[2] && metodo === 'DELETE') {
    const pontos = operador.pontos.filter((ponto) => ponto.id !== Number(rota[2]));
    if (pontos.length === operador.pontos.length) {
      return json({ codigo: 'REGISTRO_NAO_ENCONTRADO', mensagem: 'Vínculo com o ponto não encontrado.' }, 404);
    }
    operador.pontos = pontos;
    return new Response(null, { status: 204 });
  }

  return json({ codigo: 'REGISTRO_NAO_ENCONTRADO', mensagem: 'Rota não encontrada.' }, 404);
};