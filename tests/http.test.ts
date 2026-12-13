import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, asApiError, createApiClient, fieldErrors } from '../src/services/http';

const baseUrl = 'http://api.example.test/api/v1';
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status,
  headers: { 'Content-Type': 'application/json' } });

test('query preserva false e zero, omite vazios e codifica offset positivo', async () => {
  let requested = '';
  const client = createApiClient({ baseUrl, fetcher: async url => { requested = String(url); return json({}); } });
  await client.get('/materiais', { ativo: false, page: 0, size: 20, inicio: '2026-12-12T12:00:00+03:00', ausente: undefined, nulo: null });
  const url = new URL(requested);
  assert.equal(url.searchParams.get('ativo'), 'false');
  assert.equal(url.searchParams.get('page'), '0');
  assert.equal(url.searchParams.get('inicio'), '2026-12-12T12:00:00+03:00');
  assert.equal(url.searchParams.has('ausente'), false);
  assert.equal(url.searchParams.has('nulo'), false);
});

test('envia JSON e Bearer nas mutações; chamada pública não envia token', async () => {
  const requests: RequestInit[] = [];
  const client = createApiClient({ baseUrl, getToken: () => 'token-de-teste',
    fetcher: async (_url, options) => { requests.push(options!); return json({ id: 1 }); } });
  await client.post('/materiais', { nome: 'Papel' });
  await client.post('/auth/login', { email: 'morador@example.test', senha: 'somente-teste' }, { anonymous: true });
  assert.equal(new Headers(requests[0].headers).get('Authorization'), 'Bearer token-de-teste');
  assert.equal(new Headers(requests[0].headers).get('Content-Type'), 'application/json');
  assert.equal(requests[0].body, JSON.stringify({ nome: 'Papel' }));
  assert.equal(new Headers(requests[1].headers).has('Authorization'), false);
});

test('204 não tenta interpretar JSON', async () => {
  const client = createApiClient({ baseUrl, fetcher: async () => new Response(null, { status: 204 }) });
  assert.equal(await client.delete('/vinculo'), undefined);
});

for (const status of [400, 403, 404, 409]) {
  test(`preserva erro HTTP ${status} e o caminho do campo aninhado`, async () => {
    const client = createApiClient({ baseUrl, fetcher: async () => json({ codigo: 'REGRA_TESTADA',
      mensagem: 'Mensagem da API', errosCampos: [{ campo: 'itens[0].quantidadeEstimada', mensagem: 'deve ser positiva' }] }, status) });
    await assert.rejects(client.post('/solicitacoes', {}), error => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, status);
      assert.equal(error.codigo, 'REGRA_TESTADA');
      assert.equal(error.message, 'Mensagem da API');
      assert.equal(fieldErrors(error)['itens[0].quantidadeEstimada'], 'deve ser positiva');
      return true;
    });
  });
}

test('401 encerra somente a sessão correspondente à requisição', async () => {
  let token = 'anterior';
  let encerramentos = 0;
  const client = createApiClient({ baseUrl, getToken: () => token, unauthorized: () => encerramentos++,
    fetcher: async () => { token = 'nova-sessao'; return json({}, 401); } });
  await assert.rejects(client.get('/contexto'), ApiError);
  assert.equal(encerramentos, 0);
  const current = createApiClient({ baseUrl, getToken: () => token, unauthorized: () => encerramentos++,
    fetcher: async () => json({}, 401) });
  await assert.rejects(current.get('/contexto'), ApiError);
  assert.equal(encerramentos, 1);
  await assert.rejects(current.post('/auth/login', {}, { anonymous: true }), ApiError);
  assert.equal(encerramentos, 1);
});

test('falha de rede não repete uma mutação', async () => {
  let calls = 0;
  const client = createApiClient({ baseUrl, fetcher: async () => { calls++; throw new TypeError('offline'); } });
  await assert.rejects(client.put('/materiais/1', { nome: 'Papel' }), error => {
    assert.equal(asApiError(error).codigo, 'ERRO_DE_REDE');
    return true;
  });
  assert.equal(calls, 1);
});

test('HTML de erro e corpo inválido não vazam para a interface', async () => {
  const client = createApiClient({ baseUrl, fetcher: async () => new Response('<html>detalhe interno</html>', { status: 500 }) });
  await assert.rejects(client.get('/materiais'), error => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.codigo, 'HTTP_500');
    assert.equal(error.message.includes('<html>'), false);
    return true;
  });
  const invalid = createApiClient({ baseUrl, fetcher: async () => new Response('inválido', { status: 200 }) });
  await assert.rejects(invalid.get('/materiais'), error => asApiError(error).codigo === 'RESPOSTA_INVALIDA');
});

test('timeout é limitado e não repete o envio', async () => {
  let calls = 0;
  const client = createApiClient({ baseUrl, timeoutMs: 10, fetcher: async (_url, options) => {
    calls++;
    return new Promise<Response>((_resolve, reject) => options!.signal!.addEventListener('abort',
      () => reject(new DOMException('Abortado', 'AbortError')), { once: true }));
  } });
  await assert.rejects(client.post('/moradores', {}), error => asApiError(error).codigo === 'TEMPO_ESGOTADO');
  assert.equal(calls, 1);
});

test('cancelamento externo continua distinguível de falha de rede', async () => {
  const controller = new AbortController();
  const client = createApiClient({ baseUrl, fetcher: async (_url, options) => new Promise<Response>((_resolve, reject) => {
    options!.signal!.addEventListener('abort', () => reject(new DOMException('Abortado', 'AbortError')), { once: true });
  }) });
  const pending = client.get('/materiais', undefined, { signal: controller.signal });
  controller.abort();
  await assert.rejects(pending, error => error instanceof Error && error.name === 'AbortError');
});

test('URL malformada é reportada sem enviar requisição', async () => {
  const client = createApiClient({ baseUrl: 'inválida', fetcher: async () => { throw new Error('não deveria executar'); } });
  await assert.rejects(client.get('/materiais'), error => asApiError(error).codigo === 'CONFIGURACAO_INVALIDA');
});
