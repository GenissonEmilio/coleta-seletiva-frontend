import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const apiUrl = process.env.E2E_API_URL;
const adminEmail = process.env.E2E_ADMIN_EMAIL;
const senha = process.env.E2E_PASSWORD;
const stamp = Date.now().toString(36);
let adminToken = '';

async function api(method: string, path: string, body?: unknown, token = adminToken) {
  const response = await fetch(`${apiUrl}${path}`, { method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}) });
  const result = await response.json();
  expect(response.ok, `${method} ${path}: ${JSON.stringify(result)}`).toBeTruthy();
  return result;
}

async function entrar(page: Page, email = adminEmail!) {
  await page.goto('/conta');
  await page.getByLabel(/^E-mail/).fill(email);
  await page.getByLabel(/^Senha/).fill(senha!);
  await page.getByRole('button', { name: 'Entrar na conta', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sair da conta', exact: true })).toBeVisible();
}

async function navegar(page: Page, label: string) {
  await page.getByLabel(`Navegar para ${label}`, { exact: true }).click();
}

async function semOverflow(page: Page) {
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

async function foto(page: Page, filename: string) {
  await semOverflow(page);
  if (process.env.E2E_SAVE_EVIDENCE === '1') {
    await mkdir('docs/evidencias/imagens', { recursive: true });
    await page.screenshot({ path: `docs/evidencias/imagens/${filename}.png`, fullPage: true });
  }
}

test.beforeAll(async () => {
  if (!apiUrl || !adminEmail || !senha) throw new Error('Configure E2E_API_URL, E2E_ADMIN_EMAIL e E2E_PASSWORD para uma API/banco descartáveis.');
  adminToken = (await api('POST', '/auth/login', { email: adminEmail, senha }, '')).token;
});

test('acesso, criação, edição, duplicidade e inativação de material', async ({ page }, info) => {
  const nome = `Papel ${stamp}-${info.project.name}`;
  await entrar(page);
  await navegar(page, 'Início');
  await foto(page, `inicio-${info.project.name}`);
  await navegar(page, 'Materiais');
  await page.getByRole('button', { name: 'Novo material', exact: true }).click();
  await page.getByRole('button', { name: 'Salvar material', exact: true }).click();
  await expect(page.getByText('Informe o nome do material.', { exact: true })).toBeVisible();
  await page.getByLabel(/^Nome/).fill(nome);
  await page.getByRole('radio', { name: /Quilograma/ }).click();
  await page.getByLabel(/^Descrição/).fill('Papel limpo e seco');
  await page.getByLabel(/^Orientação de preparo/).fill('Separar sem resíduos');
  await page.getByRole('button', { name: 'Salvar material', exact: true }).click();
  await expect(page.getByText('Material cadastrado.', { exact: true })).toBeVisible();
  await foto(page, `material-${info.project.name}`);
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  await page.getByLabel(/^Descrição/).fill('Papel e papelão secos');
  await page.getByRole('button', { name: 'Salvar material', exact: true }).click();
  await expect(page.getByText('Material atualizado.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Inativar', exact: true }).click();
  await page.getByRole('button', { name: 'Inativar', exact: true }).last().click();
  await expect(page.getByText('Material inativado.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Reativar', exact: true }).click();
  await page.getByRole('button', { name: 'Reativar', exact: true }).last().click();
  await expect(page.getByText('Material reativado.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Fechar', exact: true }).click();
  await page.getByRole('button', { name: 'Novo material', exact: true }).click();
  await page.getByLabel(/^Nome/).fill(nome);
  await page.getByRole('radio', { name: /Quilograma/ }).click();
  await page.getByRole('button', { name: 'Salvar material', exact: true }).click();
  await expect(page.getByLabel(/^Nome/)).toHaveValue(nome);
  await expect(page.getByText(/material.*nome|nome.*material/i).first()).toBeVisible();
  await semOverflow(page);
});

test('paginação, filtro e consulta por ID de morador', async ({ page }, info) => {
  for (let i = 0; i < 11; i++) await api('POST', '/materiais', {
    nome: `Amostra ${stamp}-${info.project.name}-${String(i).padStart(2, '0')}`, unidade: 'UNIDADE' });
  const morador = await api('POST', '/moradores', { nome: `Morador ${info.project.name}`,
    email: `consulta-${stamp}-${info.project.name}@example.org` });
  await entrar(page);
  await navegar(page, 'Materiais');
  await page.getByRole('radio', { name: '10', exact: true }).click();
  await page.getByRole('button', { name: 'Próxima', exact: true }).click();
  await expect(page.getByText(/Página 2 de/)).toBeVisible();
  const filteredResponse = page.waitForResponse(response => response.url().includes('/materiais?')
    && new URL(response.url()).searchParams.get('ativo') === 'false');
  await page.getByRole('radio', { name: 'Inativos', exact: true }).click();
  expect(new URL((await filteredResponse).url()).searchParams.get('page')).toBe('0');
  await expect(page.getByText(/nenhum material/i).first()).toBeVisible();
  await navegar(page, 'Moradores');
  await page.getByLabel('ID do morador').fill('99999999');
  await page.getByRole('button', { name: 'Buscar morador', exact: true }).click();
  await expect(page.getByText(/não encontrado/i).first()).toBeVisible();
  await page.getByLabel('ID do morador').fill(String(morador.id));
  await page.getByRole('button', { name: 'Buscar morador', exact: true }).click();
  await expect(page.getByText(morador.nome, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Inativar morador', exact: true }).click();
  await page.getByRole('button', { name: 'Inativar morador', exact: true }).last().click();
  await expect(page.getByText('Morador inativado.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Reativar morador', exact: true }).click();
  await page.getByRole('button', { name: 'Reativar morador', exact: true }).last().click();
  await expect(page.getByText('Morador reativado.', { exact: true })).toBeVisible();
  await foto(page, `morador-admin-${info.project.name}`);
});

test('cadastro de morador, validação, endereço, seleção e troca de sessão', async ({ page }, info) => {
  const email = `cadastro-${stamp}-${info.project.name}@example.org`;
  await page.goto('/conta');
  await page.getByRole('radio', { name: 'Criar conta de morador', exact: true }).click();
  await page.getByLabel('Nome completo').fill('Moradora de teste');
  await page.getByLabel(/^E-mail/).fill(email);
  await page.getByLabel(/^Senha/).fill(senha!);
  await page.getByRole('button', { name: 'Criar minha conta', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sair da conta', exact: true })).toBeVisible();
  await expect(page.getByLabel('Navegar para Materiais', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Navegar para Pontos', { exact: true })).toHaveCount(0);
  await navegar(page, 'Moradores');
  await page.getByRole('button', { name: 'Editar dados', exact: true }).click();
  await page.getByLabel('Nome').fill('Moradora atualizada');
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(page.getByText('Dados do morador atualizados.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Novo endereço', exact: true }).click();
  await page.getByRole('button', { name: 'Cadastrar endereço', exact: true }).click();
  await expect(page.getByText('Informe o logradouro.', { exact: true })).toBeVisible();
  await page.getByLabel('Logradouro').fill('Rua do Ipê');
  await page.getByRole('switch', { name: 'Sem número', exact: true }).click();
  await page.getByLabel('Bairro').fill('Centro');
  await page.getByLabel('Município').fill('Aracaju');
  await page.getByLabel('UF').fill('se');
  await page.getByLabel('CEP').fill('49000000');
  await page.getByRole('button', { name: 'Cadastrar endereço', exact: true }).click();
  await expect(page.getByText('Rua do Ipê', { exact: false }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Selecionar endereço', exact: true }).click();
  await expect(page.getByText(/Endereço selecionado:/).first()).toBeVisible();
  await foto(page, `enderecos-${info.project.name}`);
  await page.getByRole('button', { name: /^Editar Rua do Ipê/ }).click();
  await page.getByLabel('Complemento').fill('Portão verde');
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await navegar(page, 'Conta');
  await page.getByRole('button', { name: 'Sair da conta', exact: true }).click();
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await entrar(page);
  await navegar(page, 'Início');
  await expect(page.getByText(/Endereço escolhido:/)).toHaveCount(0);
  await navegar(page, 'Materiais');
  await expect(page.getByRole('button', { name: 'Novo material', exact: true })).toBeVisible();
  await semOverflow(page);
});

test('cadastro administrativo preserva formulário quando e-mail é duplicado', async ({ page }, info) => {
  const email = `duplicidade-${stamp}-${info.project.name}@example.org`;
  await api('POST', '/moradores', { nome: 'Morador existente', email });
  await entrar(page);
  await navegar(page, 'Moradores');
  await page.getByRole('button', { name: 'Novo morador', exact: true }).click();
  await page.getByLabel('Nome').fill('Novo morador');
  await page.getByLabel('E-mail').fill(email);
  await page.getByRole('button', { name: 'Cadastrar', exact: true }).click();
  await expect(page.getByLabel('E-mail')).toHaveValue(email);
  await expect(page.getByText(/e-mail.*cadastrado/i).first()).toBeVisible();
  await foto(page, `erro-email-${info.project.name}`);
  await page.getByLabel('E-mail').fill(`novo-${email}`);
  await page.getByRole('button', { name: 'Cadastrar', exact: true }).click();
  await expect(page.getByText('Morador cadastrado.', { exact: true })).toBeVisible();
});

test('login inválido, rede indisponível e navegação por teclado', async ({ page }) => {
  await page.goto('/conta');
  await page.getByLabel('E-mail').fill('inexistente@example.org');
  await page.getByLabel('Senha').fill('senha-incorreta');
  await page.getByRole('button', { name: 'Entrar na conta', exact: true }).click();
  await expect(page.getByText(/credenciais|e-mail.*senha/i).first()).toBeVisible();
  await page.route('**/api/v1/auth/login', route => route.abort('failed'));
  await page.getByRole('button', { name: 'Entrar na conta', exact: true }).click();
  await expect(page.getByText(/Não foi possível conectar à API/)).toBeVisible();
  await page.getByLabel('E-mail').focus();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Senha')).toBeFocused();
  await semOverflow(page);
});

test('administração de pontos, validação e conflito com solicitações abertas', async ({ page }, info) => {
  const nome = `Ecoponto do Ipê ${info.project.name}`;
  const endereco = { logradouro: 'Rua do Ipê', semNumero: true, bairro: 'Centro',
    municipio: 'Aracaju', uf: 'SE', cep: '49000000', complemento: 'Galpão 2' };
  const botao = (name: string) => page.getByRole('button', { name, exact: true });
  const campoTexto = (name: string) => page.getByRole('textbox', { name, exact: true });
  const resposta = (metodo: string, caminho: string) => page.waitForResponse((response) =>
    response.request().method() === metodo && new URL(response.url()).pathname.endsWith(caminho));

  await entrar(page);
  await navegar(page, 'Pontos');
  await botao('Novo ponto').click();
  const invalido = resposta('POST', '/pontos');
  await botao('Salvar ponto').click();
  expect((await invalido).status()).toBe(400);
  for (const campo of ['Nome', 'Logradouro', 'Bairro', 'Município', 'UF', 'CEP']) {
    await expect(campoTexto(campo)).toHaveAttribute('aria-invalid', 'true');
  }
  await foto(page, `pontos-cadastro-invalido-${info.project.name}`);
  await campoTexto('Nome').fill(nome);
  await campoTexto('Logradouro').fill(endereco.logradouro);
  await campoTexto('Bairro').fill(endereco.bairro);
  await campoTexto('Município').fill(endereco.municipio);
  await campoTexto('UF').fill('se');
  await campoTexto('CEP').fill('49000-000');
  await campoTexto('Complemento').fill(endereco.complemento);
  await campoTexto('Contato').fill('ecoponto@example.org');
  await campoTexto('Horários').fill('Seg a sex, 8h às 17h');
  await page.getByRole('switch', { name: 'Sem número', exact: true }).click();
  await expect(campoTexto('Número')).toHaveAttribute('readonly', '');
  await page.getByRole('switch', { name: 'Recolhimento domiciliar', exact: true }).click();

  const cadastro = resposta('POST', '/pontos');
  await botao('Salvar ponto').click();
  const criado = await cadastro;
  expect(criado.status()).toBe(201);
  const { id } = await criado.json();
  await expect(page.getByText('Ponto cadastrado.', { exact: true })).toBeVisible();
  await expect(page.getByText('Rua do Ipê, s/n', { exact: true })).toBeVisible();
  await foto(page, `pontos-detalhe-${info.project.name}`);

  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  await expect(campoTexto('Contato')).toHaveValue('ecoponto@example.org');
  await foto(page, `pontos-edicao-${info.project.name}`);
  await campoTexto('Horários').fill('Seg a sáb, 9h às 18h');
  await botao('Salvar ponto').click();
  await expect(page.getByText('Ponto atualizado.', { exact: true })).toBeVisible();
  await expect(page.getByText('Seg a sáb, 9h às 18h', { exact: true })).toBeVisible();

  await botao('Inativar').click();
  await botao('Inativar').last().click();
  await expect(page.getByText('Ponto inativado.', { exact: true })).toBeVisible();
  await botao('Voltar à lista').click();
  await page.getByRole('radio', { name: 'Ativos', exact: true }).click();
  await expect(page.getByText('Carregando pontos…')).toHaveCount(0);
  await expect(botao(`Detalhes de ${nome}`)).toHaveCount(0);
  await page.getByRole('radio', { name: 'Inativos', exact: true }).click();
  await botao(`Detalhes de ${nome}`).click();
  await botao('Reativar').click();
  await botao('Reativar').last().click();
  await expect(page.getByText('Ponto reativado.', { exact: true })).toBeVisible();

  const material = await api('POST', '/materiais', { nome: `Vidro FE-07 ${stamp}-${info.project.name}`, unidade: 'KG' });
  await api('PUT', `/pontos/${id}/materiais/${material.id}`, {});
  const morador = await api('POST', '/auth/cadastro', {
    nome: 'Moradora do Ipê', email: `pontos-${stamp}-${info.project.name}@example.org`, senha,
  }, '');
  const doMorador = await api('POST', `/moradores/${morador.contexto.id}/enderecos`, endereco, morador.token);
  await api('POST', '/solicitacoes', {
    enderecoId: doMorador.id, pontoId: id, itens: [{ materialId: material.id, quantidadeEstimada: 1 }],
  }, morador.token);

  const bloqueio = resposta('PATCH', `/pontos/${id}/situacao`);
  await botao('Inativar').click();
  await botao('Inativar').last().click();
  const conflito = await bloqueio;
  expect(conflito.status()).toBe(409);
  const { codigo, mensagem } = await conflito.json();
  expect(codigo).toBe('PONTO_COM_SOLICITACOES_ABERTAS');
  await expect(page.getByText(mensagem, { exact: true })).toBeVisible();
  await expect(botao('Inativar')).toBeEnabled();
  expect((await api('GET', `/pontos/${id}`)).ativo).toBe(true);
  await foto(page, `pontos-bloqueio-${info.project.name}`);
  await botao('Voltar à lista').click();
  await expect(botao(`Detalhes de ${nome}`)).toHaveCount(0);
  await page.getByRole('radio', { name: 'Ativos', exact: true }).click();
  await expect(botao(`Detalhes de ${nome}`)).toBeVisible();
  await foto(page, `pontos-lista-${info.project.name}`);

  for (let i = 0; i < 11; i++) {
    await api('POST', '/pontos', { ...endereco, nome: `Ponto ${info.project.name} ${i}`, recolhimentoDomiciliar: false });
  }
  await page.getByRole('radio', { name: '10', exact: true }).click();
  await expect(page.getByText(/Página 1 de [2-9]/)).toBeVisible();
  await botao('Próxima').click();
  await expect(page.getByText(/Página 2 de [2-9]/)).toBeVisible();
  await page.getByRole('radio', { name: 'Inativos', exact: true }).click();
  await expect(page.getByText('Nenhum ponto encontrado', { exact: true })).toBeVisible();
});