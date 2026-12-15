import { test, expect, type Page, type TestInfo } from '@playwright/test';
import { aguardarFocoNaJanela, api, criarMorador, criarOperador, entrar, foto, navegar, prepararAdmin, stamp } from './apoio';

/**
 * Percorre todas as telas da Unidade 2, por perfil, em 360 px e 1366 px, contra uma API real. Cada tela
 * precisa abrir, mostrar o título, terminar de carregar, não gerar erro de página nem rolagem horizontal.
 * Com E2E_SAVE_EVIDENCE=aceite grava as capturas "aceite-tela-*" em docs/evidencias/imagens.
 */
const projeto = (info: TestInfo) => info.project.name;

interface Cenario {
  ponto: { id: number; nome: string };
  morador: { email: string };
  operador: { email: string };
  protocolo: string;
}
const cenarios: Record<string, Cenario> = {};

async function montar(nome: string): Promise<Cenario> {
  const sufixo = `${stamp}-${nome}-telas`;
  const papel = await api('POST', '/materiais', { nome: `Tela Papel ${sufixo}`, unidade: 'KG' });
  const ponto = await api('POST', '/pontos', {
    nome: `Ecoponto das Telas ${sufixo}`, logradouro: 'Rua das Telas', numero: '10', semNumero: false, bairro: 'Centro',
    municipio: 'Aracaju', uf: 'SE', cep: '49000000', contato: 'telas@example.org', horarios: 'Seg a sex, 8h às 17h',
    recolhimentoDomiciliar: true,
  });
  await api('PUT', `/pontos/${ponto.id}/materiais/${papel.id}`, {});
  const morador = await criarMorador(sufixo, 'Rua das Telas');
  const operador = await criarOperador(sufixo, ponto.id);
  const solicitacao = await api('POST', '/solicitacoes', {
    pontoId: ponto.id, enderecoId: morador.enderecoId, itens: [{ materialId: papel.id, quantidadeEstimada: 2.5 }],
  }, morador.token);
  return { ponto: { id: ponto.id, nome: ponto.nome }, morador, operador, protocolo: solicitacao.protocolo };
}

/** Espera o título aparecer e as consultas terminarem; depois confere e registra a tela. */
async function conferir(page: Page, info: TestInfo, id: string, titulo: string | RegExp) {
  await expect(page.getByRole('heading', { name: titulo, exact: typeof titulo === 'string' }).first()).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  await foto(page, `aceite-tela-${id}-${projeto(info)}`);
}

function vigiarErros(page: Page) {
  const erros: string[] = [];
  page.on('pageerror', (erro) => erros.push(erro.message));
  return erros;
}

test.describe('Telas da Unidade 2 nas duas larguras', () => {
  test.describe.configure({ mode: 'serial' });
  test.beforeAll(prepararAdmin);

  test('visitante: início, consulta pública e acesso', async ({ page }, info) => {
    cenarios[projeto(info)] ??= await montar(projeto(info));
    const erros = vigiarErros(page);
    await page.goto('/');
    await conferir(page, info, 'inicio-visitante', 'Pequenas escolhas. Novos destinos.');
    await navegar(page, 'Consultar pontos de coleta');
    await conferir(page, info, 'consulta', 'Consultar pontos de coleta');
    await page.getByRole('button', { name: `Ver detalhes de ${cenarios[projeto(info)].ponto.nome}` }).click();
    await expect(page.getByText(`Tela Papel`, { exact: false }).first()).toBeVisible();
    await conferir(page, info, 'consulta-detalhe', /Ecoponto das Telas/);
    await navegar(page, 'Conta');
    await conferir(page, info, 'conta-entrar', 'Entre para participar');
    await page.getByRole('radio', { name: 'Criar conta', exact: true }).click();
    await conferir(page, info, 'conta-cadastro', 'Entre para participar');
    expect(erros).toEqual([]);
  });

  test('administrador: indicadores, materiais, pontos, operadores, moradores e solicitações', async ({ page }, info) => {
    const erros = vigiarErros(page);
    await entrar(page);
    await navegar(page, 'Início');
    await conferir(page, info, 'inicio-administrador', /^Olá,/);
    for (const [menu, id, titulo] of [
      ['Indicadores', 'indicadores', 'Indicadores'],
      ['Materiais', 'materiais', 'Materiais'],
      ['Pontos', 'pontos', 'Pontos de coleta'],
      ['Operadores', 'operadores', 'Operadores'],
      ['Moradores', 'moradores', 'Moradores'],
      ['Solicitações', 'solicitacoes-administrador', 'Solicitações'],
    ] as const) {
      await navegar(page, menu);
      await conferir(page, info, id, titulo);
    }
    expect(erros).toEqual([]);
  });

  test('morador: meus dados, minhas solicitações e o detalhe com histórico', async ({ page }, info) => {
    const { morador, protocolo } = cenarios[projeto(info)];
    const erros = vigiarErros(page);
    await entrar(page, morador.email);
    await navegar(page, 'Início');
    await conferir(page, info, 'inicio-morador', /^Olá,/);
    await navegar(page, 'Moradores');
    await conferir(page, info, 'meus-dados', 'Meus dados');
    await navegar(page, 'Solicitações');
    await conferir(page, info, 'minhas-solicitacoes', 'Minhas solicitações');
    await page.getByRole('button', { name: `Ver detalhe de ${protocolo}`, exact: true }).click();
    await expect(page.getByText('Histórico', { exact: true })).toBeVisible();
    await conferir(page, info, 'minha-solicitacao-detalhe', 'Minhas solicitações');
    expect(erros).toEqual([]);
  });

  test('operador: solicitações do ponto e o detalhe com as ações', async ({ page }, info) => {
    const { operador, protocolo } = cenarios[projeto(info)];
    const erros = vigiarErros(page);
    await entrar(page, operador.email);
    await navegar(page, 'Solicitações');
    await conferir(page, info, 'solicitacoes-operador', 'Solicitações');
    await page.getByRole('button', { name: `Ver detalhe de ${protocolo}`, exact: true }).click();
    await expect(page.getByRole('button', { name: 'Agendar recolhimento', exact: true })).toBeVisible();
    await conferir(page, info, 'solicitacao-operador-detalhe', 'Solicitações');
    expect(erros).toEqual([]);
  });

  test('menu: gaveta no celular e barra lateral recolhível no desktop', async ({ page }, info) => {
    await entrar(page);
    const gaveta = page.getByRole('button', { name: 'Abrir menu', exact: true });
    if (await gaveta.isVisible()) {
      await gaveta.click();
      await page.getByLabel('Navegar para Indicadores', { exact: true }).waitFor();
      await aguardarFocoNaJanela(page);
      // A gaveta desliza da esquerda: só fotografa depois que ela parou no lugar.
      await expect.poll(async () => (await page.getByLabel('Navegar para Início', { exact: true }).boundingBox())?.x ?? -1).toBeGreaterThanOrEqual(0);
      await page.waitForTimeout(150);
      await foto(page, `aceite-tela-menu-gaveta-${projeto(info)}`);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('button', { name: 'Fechar menu' }).first()).toBeHidden();
    } else {
      await expect(page.getByLabel('Navegar para Indicadores', { exact: true })).toBeVisible();
      await foto(page, `aceite-tela-menu-lateral-${projeto(info)}`);
      await page.getByRole('button', { name: 'Recolher menu lateral', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Expandir menu lateral', exact: true })).toBeVisible();
      await page.waitForTimeout(400);
      await foto(page, `aceite-tela-menu-recolhido-${projeto(info)}`);
    }
  });
});
