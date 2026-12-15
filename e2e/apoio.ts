import { expect, type Locator, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

/** Configuração da API e das contas de teste; vem do ambiente para nunca ir ao repositório. */
export const apiUrl = process.env.E2E_API_URL;
export const adminEmail = process.env.E2E_ADMIN_EMAIL;
export const senha = process.env.E2E_PASSWORD;
/** Sufixo único por execução, para os dados de teste não colidirem com os de execuções anteriores. */
export const stamp = Date.now().toString(36);
export const sessao = { admin: '' };

export interface RespostaApi<T = any> { status: number; corpo: T }

/** Chama a API sem presumir sucesso: serve para conferir também as falhas esperadas (400, 403, 409). */
export async function chamarApi<T = any>(method: string, path: string, body?: unknown, token = sessao.admin): Promise<RespostaApi<T>> {
  const resposta = await fetch(`${apiUrl}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: resposta.status, corpo: await resposta.json().catch(() => null) };
}

/** Chama a API e exige sucesso. */
export async function api(method: string, path: string, body?: unknown, token = sessao.admin) {
  const { status, corpo } = await chamarApi(method, path, body, token);
  expect(status >= 200 && status < 300, `${method} ${path}: ${status} ${JSON.stringify(corpo)}`).toBeTruthy();
  return corpo;
}

export async function autenticar(email: string, senhaDoUsuario = senha!) {
  return (await api('POST', '/auth/login', { email, senha: senhaDoUsuario }, '')).token as string;
}

export async function prepararAdmin() {
  if (!apiUrl || !adminEmail || !senha) {
    throw new Error('Configure E2E_API_URL, E2E_ADMIN_EMAIL e E2E_PASSWORD para uma API/banco descartáveis.');
  }
  sessao.admin = await autenticar(adminEmail);
}

export async function entrar(page: Page, email = adminEmail!) {
  await page.goto('/conta');
  await page.getByLabel(/^E-mail/).fill(email);
  await page.getByLabel(/^Senha/).fill(senha!);
  await page.getByRole('button', { name: 'Entrar na conta', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sair da conta', exact: true })).toBeVisible();
}

/** O menu fica numa gaveta no celular (botão "Abrir menu") e numa barra lateral no desktop. */
async function abrirMenuSePreciso(page: Page) {
  const hamburguer = page.getByRole('button', { name: 'Abrir menu', exact: true });
  if (await hamburguer.isVisible()) {
    await hamburguer.click();
    return true;
  }
  return false;
}

export async function navegar(page: Page, label: string) {
  const abriu = await abrirMenuSePreciso(page);
  await page.getByLabel(`Navegar para ${label}`, { exact: true }).click();
  if (abriu) await expect(page.getByRole('button', { name: 'Fechar menu' }).first()).toBeHidden();
}

/** Janelas (menu, diálogos) levam o foco para dentro de si logo depois de abrir; o Esc só vale depois disso. */
export async function aguardarFocoNaJanela(page: Page) {
  await page.waitForFunction(() => Boolean(document.activeElement?.closest('[aria-modal="true"], [role="dialog"]')));
}

/** Nomes dos itens do menu para o ator atual; fecha a gaveta do celular depois de ler. */
export async function itensDoMenu(page: Page) {
  const abriu = await abrirMenuSePreciso(page);
  // A gaveta é uma janela: os itens existem só depois de ela montar.
  await page.getByLabel('Navegar para Início', { exact: true }).waitFor();
  const itens = await page.evaluate(() => [...document.querySelectorAll('[aria-label^="Navegar para "]')]
    .map((item) => item.getAttribute('aria-label')!.replace('Navegar para ', '')));
  if (abriu) {
    await aguardarFocoNaJanela(page);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Fechar menu' }).first()).toBeHidden();
  }
  return itens;
}

export async function semOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(overflow).toBe(false);
  const clippedLabels = await page.evaluate(() => {
    const clipped: string[] = [];
    for (const link of document.querySelectorAll('[aria-label^="Navegar para"]')) {
      const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(walker.currentNode);
        if (range.getBoundingClientRect().bottom > window.innerHeight + 1) {
          clipped.push(walker.currentNode.textContent ?? '');
        }
      }
    }
    return clipped;
  });
  expect(clippedLabels).toEqual([]);
}

/**
 * Confere que não há rolagem horizontal e grava a captura em docs/evidencias/imagens quando E2E_SAVE_EVIDENCE
 * é "1" ou "todas" (todas as capturas), "aceite" (as de nome "aceite-...") ou "telas" (só as de nome
 * "aceite-tela-...", do percurso por todas as telas).
 * Com `alvo`, grava só aquele trecho (a rolagem das telas fica dentro do conteúdo, fora da página).
 */
export async function foto(page: Page, filename: string, alvo?: Locator) {
  await semOverflow(page);
  const modo = process.env.E2E_SAVE_EVIDENCE;
  const salvar = modo === '1' || modo === 'todas'
    || (modo === 'aceite' && filename.startsWith('aceite-'))
    || (modo === 'telas' && filename.startsWith('aceite-tela-'));
  if (salvar) {
    await mkdir('docs/evidencias/imagens', { recursive: true });
    const caminho = `docs/evidencias/imagens/${filename}.png`;
    if (alvo) {
      await alvo.scrollIntoViewIfNeeded();
      await alvo.screenshot({ path: caminho });
    } else await page.screenshot({ path: caminho, fullPage: true });
  }
}

/** Morador com conta e um endereço, criados pela API (contas fictícias). */
export async function criarMorador(sufixo: string, rua: string) {
  const cadastro = await api('POST', '/auth/cadastro', { nome: 'Moradora do Aceite', email: `morador-${sufixo}@example.org`, senha }, '');
  const endereco = await api('POST', `/moradores/${cadastro.contexto.id}/enderecos`, {
    logradouro: rua, numero: '10', semNumero: false, bairro: 'Centro', municipio: 'Aracaju', uf: 'SE', cep: '49000000',
  }, cadastro.token);
  return { id: cadastro.contexto.id as number, email: `morador-${sufixo}@example.org`, token: cadastro.token as string, enderecoId: endereco.id as number };
}

export async function criarOperador(sufixo: string, pontoId: number) {
  const operador = await api('POST', '/operadores', { nome: 'Operador do Aceite', email: `operador-${sufixo}@example.org` });
  await api('PUT', `/operadores/${operador.id}/pontos/${pontoId}`);
  await api('POST', '/usuarios', { email: `operador-${sufixo}@example.org`, senha, role: 'OPERADOR', operadorId: operador.id });
  return { id: operador.id as number, email: `operador-${sufixo}@example.org`, token: await autenticar(`operador-${sufixo}@example.org`) };
}

