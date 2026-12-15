import { test, expect, type Page, type TestInfo } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { aguardarFocoNaJanela, api, autenticar, chamarApi, entrar, foto, itensDoMenu, navegar, prepararAdmin, senha, stamp } from './apoio';

/**
 * Roteiro executável dos oito cenários de aceite (seção 13 dos requisitos), mais o cenário de versão
 * desatualizada com proteção contra envio duplicado e as conferências de teclado, rede e troca de ator.
 * Roda contra uma API e um banco descartáveis, em 360 px e 1366 px.
 *
 * E2E_FASE: vazio = tudo de uma vez; "antes" = cenários 1 a 8 até o reinício; "depois" = só a conferência
 * depois de reiniciar a API (cenário 8). E2E_ESTADO guarda o que a fase "antes" precisa passar à "depois".
 */
const fase = process.env.E2E_FASE ?? '';
const arquivoEstado = process.env.E2E_ESTADO ?? path.join('node_modules', '.cache', 'aceite-estado.json');

interface Material { id: number; nome: string }
interface Registro { id: number; protocolo: string }
interface Dados {
  papel: Material; plastico: Material; vidro: Material;
  ponto: { id: number; nome: string; municipio: string };
  morador: { id: number; email: string; token: string; enderecoId: number };
  operador: { id: number; email: string; token: string };
  solicitacoes: Record<'A' | 'B' | 'C' | 'D', Registro>;
}
interface Fotografia {
  grupos: { nome: string; unidade: string; quantidadeEfetiva: number }[];
  solicitacoes: Record<string, { situacao: string; eventos: number }>;
}

const dados: Record<string, Dados> = {};
const projeto = (info: TestInfo) => info.project.name;
const exato = (texto: string) => new RegExp(`^${texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);

/** Data digitável (DDMMAAAA) alguns dias à frente; a folga cobre a diferença de fuso da máquina. */
function dataEm(dias: number) {
  const data = new Date(Date.now() + dias * 86400000);
  return `${String(data.getDate()).padStart(2, '0')}${String(data.getMonth() + 1).padStart(2, '0')}${data.getFullYear()}`;
}

const cartao = (page: Page, titulo: string) => page.getByRole('heading', { name: titulo, exact: true }).locator('..');

async function criarMorador(sufixo: string, rua: string) {
  const cadastro = await api('POST', '/auth/cadastro', { nome: 'Moradora do Aceite', email: `morador-${sufixo}@example.org`, senha }, '');
  const endereco = await api('POST', `/moradores/${cadastro.contexto.id}/enderecos`, {
    logradouro: rua, numero: '10', semNumero: false, bairro: 'Centro', municipio: 'Aracaju', uf: 'SE', cep: '49000000',
  }, cadastro.token);
  return { id: cadastro.contexto.id as number, email: `morador-${sufixo}@example.org`, token: cadastro.token as string, enderecoId: endereco.id as number };
}

async function criarOperador(sufixo: string, pontoId: number) {
  const operador = await api('POST', '/operadores', { nome: 'Operador do Aceite', email: `operador-${sufixo}@example.org` });
  await api('PUT', `/operadores/${operador.id}/pontos/${pontoId}`);
  await api('POST', '/usuarios', { email: `operador-${sufixo}@example.org`, senha, role: 'OPERADOR', operadorId: operador.id });
  return { id: operador.id as number, email: `operador-${sufixo}@example.org`, token: await autenticar(`operador-${sufixo}@example.org`) };
}

async function solicitar(d: Dados, itens: [Material, number][]) {
  const criada = await api('POST', '/solicitacoes', {
    pontoId: d.ponto.id, enderecoId: d.morador.enderecoId,
    itens: itens.map(([material, quantidade]) => ({ materialId: material.id, quantidadeEstimada: quantidade })),
  }, d.morador.token);
  return { id: criada.id as number, protocolo: criada.protocolo as string };
}

const detalhe = (d: Dados, id: number, token = d.operador.token) => api('GET', `/solicitacoes/${id}`, undefined, token);

async function abrirSolicitacao(page: Page, protocolo: string) {
  await navegar(page, 'Solicitações');
  await page.getByRole('button', { name: `Ver detalhe de ${protocolo}`, exact: true }).click();
  await expect(page.getByText(protocolo, { exact: true }).first()).toBeVisible();
}

async function agendarPelaTela(page: Page, dias: number, hora = '1000') {
  await page.getByRole('button', { name: 'Agendar recolhimento', exact: true }).click();
  await page.getByLabel(/^Data do recolhimento/).fill(dataEm(dias));
  await page.getByLabel(/^Hora/).fill(hora);
  await page.getByRole('button', { name: 'Confirmar agendamento', exact: true }).click();
  await expect(page.getByText(/^Recolhimento agendado para/)).toBeVisible();
}

async function iniciarPelaTela(page: Page) {
  await page.getByRole('button', { name: 'Iniciar recolhimento', exact: true }).click();
  await page.getByRole('button', { name: 'Iniciar recolhimento', exact: true }).last().click();
  await expect(page.getByText(/^Recolhimento iniciado\./)).toBeVisible();
}

/** Percorre as páginas de uma lista de opções até achar a que tem o nome (o catálogo cresce com o uso). */
async function escolherOpcao(page: Page, nome: string, proxima: string) {
  for (let tentativa = 0; tentativa < 10; tentativa += 1) {
    await page.getByRole('radio').first().waitFor({ timeout: 8000 });
    const opcao = page.getByRole('radio', { name: nome, exact: true });
    if (await opcao.count()) {
      await opcao.click();
      return;
    }
    const seguinte = page.getByRole('button', { name: proxima, exact: true });
    if (!(await seguinte.count()) || await seguinte.isDisabled()) break;
    await seguinte.click();
    await page.waitForTimeout(400);
  }
  throw new Error(`Opção "${nome}" não encontrada na lista.`);
}

/** Escolhe o material da linha `linha` do formulário (cada linha tem a sua lista de opções). */
async function escolherMaterial(page: Page, linha: number, material: Material, unidade: string) {
  await page.getByRole('radiogroup', { name: `Material ${linha}` }).getByRole('radio', { name: `${material.nome} (${unidade})`, exact: true }).click();
}

async function estadoAnterior(): Promise<Record<string, Dados & { fotografia: Fotografia }>> {
  return JSON.parse(await readFile(arquivoEstado, 'utf8'));
}

async function guardarEstado(info: TestInfo, fotografia: Fotografia) {
  let atual: Record<string, unknown> = {};
  try { atual = JSON.parse(await readFile(arquivoEstado, 'utf8')); } catch { /* primeira escrita */ }
  const d = dados[projeto(info)];
  atual[projeto(info)] = { ...d, morador: { ...d.morador, token: '' }, operador: { ...d.operador, token: '' }, fotografia };
  await mkdir(path.dirname(arquivoEstado), { recursive: true });
  await writeFile(arquivoEstado, JSON.stringify(atual));
}

/** Fotografia do que os cenários produziram: indicadores dos materiais do teste e histórico de cada solicitação. */
async function tirarFotografia(d: Dados): Promise<Fotografia> {
  const { corpo } = await chamarApi('GET', '/indicadores/recolhimentos?size=100');
  const nossos = new Set([d.papel.id, d.plastico.id, d.vidro.id]);
  const solicitacoes: Fotografia['solicitacoes'] = {};
  for (const [letra, registro] of Object.entries(d.solicitacoes)) {
    const lida = await detalhe(d, registro.id);
    solicitacoes[letra] = { situacao: lida.situacao, eventos: lida.historico.length };
  }
  return {
    grupos: corpo.content.filter((g: any) => nossos.has(g.materialId))
      .map((g: any) => ({ nome: g.nomeMaterial, unidade: g.unidade, quantidadeEfetiva: g.quantidadeEfetiva })),
    solicitacoes,
  };
}

async function conferirIndicadoresNaTela(page: Page, grupos: Fotografia['grupos']) {
  await navegar(page, 'Indicadores');
  await expect(page.getByLabel(/^Concluída: \d+$/)).toBeVisible();
  const resumo = (await chamarApi('GET', '/indicadores/solicitacoes')).corpo as { situacao: string; total: number }[];
  const rotulos: Record<string, string> = { SOLICITADA: 'Solicitada', AGENDADA: 'Agendada', EM_RECOLHIMENTO: 'Em recolhimento', CONCLUIDA: 'Concluída', RECUSADA: 'Recusada', CANCELADA: 'Cancelada' };
  for (const linha of resumo) await expect(page.getByLabel(`${rotulos[linha.situacao]}: ${linha.total}`)).toBeVisible();
  await page.getByRole('radio', { name: '100', exact: true }).click();
  const unidades: Record<string, string> = { KG: 'Quilograma (kg)', LITRO: 'Litro (L)', UNIDADE: 'Unidade' };
  const curtas: Record<string, string> = { KG: 'kg', LITRO: 'L', UNIDADE: 'un.' };
  for (const grupo of grupos) {
    const valor = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 }).format(grupo.quantidadeEfetiva);
    await expect(page.getByLabel(`${grupo.nome}, ${unidades[grupo.unidade]}: ${valor} ${curtas[grupo.unidade]}`, { exact: true })).toBeVisible();
  }
}

test.describe('Aceite: oito cenários da seção 13', () => {
  test.describe.configure({ mode: 'serial' });
  test.beforeAll(prepararAdmin);

  if (fase !== 'depois') {
    test('Cenário 1: cadastro e pesquisa de ponto que aceita papel e plástico por município e material', async ({ page, browser }, info) => {
      const sufixo = `${stamp}-${projeto(info)}`;
      const [papel, plastico, vidro] = await Promise.all([
        api('POST', '/materiais', { nome: `Aceite Papel ${sufixo}`, unidade: 'KG' }),
        api('POST', '/materiais', { nome: `Aceite Plástico ${sufixo}`, unidade: 'UNIDADE' }),
        api('POST', '/materiais', { nome: `Aceite Vidro ${sufixo}`, unidade: 'KG' }),
      ]);
      const municipio = `Município ${sufixo}`;
      const nomePonto = `Ecoponto do Aceite ${sufixo}`;

      await entrar(page);
      expect(await itensDoMenu(page)).toEqual(expect.arrayContaining(['Pontos', 'Materiais', 'Operadores', 'Indicadores']));
      await navegar(page, 'Pontos');
      await page.getByRole('button', { name: 'Novo ponto', exact: true }).click();
      await page.getByRole('textbox', { name: 'Nome', exact: true }).fill(nomePonto);
      await page.getByRole('textbox', { name: 'Logradouro', exact: true }).fill('Rua do Aceite');
      await page.getByRole('textbox', { name: 'Número', exact: true }).fill('100');
      await page.getByRole('textbox', { name: 'Bairro', exact: true }).fill('Centro');
      await page.getByRole('textbox', { name: 'Município', exact: true }).fill(municipio);
      await page.getByRole('textbox', { name: 'UF', exact: true }).fill('se');
      await page.getByRole('textbox', { name: 'CEP', exact: true }).fill('49000-000');
      await page.getByRole('textbox', { name: 'Contato', exact: true }).fill('aceite@example.org');
      await page.getByRole('textbox', { name: 'Horários', exact: true }).fill('Seg a sex, 8h às 17h');
      await page.getByRole('switch', { name: 'Recolhimento domiciliar', exact: true }).click();
      const cadastro = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname.endsWith('/pontos'));
      await page.getByRole('button', { name: 'Salvar ponto', exact: true }).click();
      const criado = await cadastro;
      expect(criado.status()).toBe(201);
      const ponto = { id: (await criado.json()).id as number, nome: nomePonto, municipio };
      await expect(page.getByText('Ponto cadastrado.', { exact: true })).toBeVisible();
      await foto(page, `aceite-1-ponto-cadastrado-${projeto(info)}`);

      await page.getByRole('button', { name: 'Materiais aceitos', exact: true }).click();
      for (const [material, unidade, limite] of [[papel, 'kg', ''], [plastico, 'un.', '8']] as const) {
        await page.getByRole('button', { name: 'Associar material', exact: true }).click();
        await escolherOpcao(page, `${material.nome} (${unidade})`, 'Próxima');
        if (limite) await page.getByLabel(/^Limite por solicitação/).fill(limite);
        await page.getByRole('button', { name: 'Salvar vínculo', exact: true }).click();
        await expect(page.getByText(material.nome, { exact: false }).first()).toBeVisible();
      }
      await foto(page, `aceite-1-materiais-aceitos-${projeto(info)}`);

      // Pesquisa pública (visitante, sem login) por município e por material.
      const visitante = await browser.newContext({ baseURL: info.project.use.baseURL, viewport: info.project.use.viewport,
        isMobile: info.project.use.isMobile, hasTouch: info.project.use.hasTouch });
      const publica = await visitante.newPage();
      await publica.goto('/consulta');
      await publica.getByLabel('Município').fill(municipio);
      await publica.getByRole('button', { name: 'Buscar', exact: true }).click();
      await expect(publica.getByRole('button', { name: `Ver detalhes de ${nomePonto}`, exact: true })).toBeVisible();

      const filtrarPorMaterial = async (material: Material, unidade: string) => {
        const mobile = await publica.getByRole('button', { name: 'Mais opções', exact: true }).isVisible();
        await publica.getByRole('button', { name: mobile ? 'Mais opções' : 'Escolher material', exact: true }).click();
        if (mobile) await publica.getByRole('button', { name: 'Escolher material', exact: true }).click();
        await escolherOpcao(publica, `${material.nome} (${unidade})`, 'Mais materiais');
        await publica.getByRole('button', { name: 'Buscar', exact: true }).click();
      };
      await filtrarPorMaterial(papel, 'kg');
      await expect(publica.getByRole('button', { name: `Ver detalhes de ${nomePonto}`, exact: true })).toBeVisible();
      await foto(publica, `aceite-1-pesquisa-papel-${projeto(info)}`);
      await filtrarPorMaterial(vidro, 'kg');
      await expect(publica.getByText('Nenhum ponto encontrado', { exact: true })).toBeVisible();
      await foto(publica, `aceite-1-pesquisa-vidro-${projeto(info)}`);
      await visitante.close();

      const morador = await criarMorador(sufixo, 'Rua do Aceite');
      const operador = await criarOperador(sufixo, ponto.id);
      dados[projeto(info)] = { papel, plastico, vidro, ponto, morador, operador, solicitacoes: {} as Dados['solicitacoes'] };
    });

    test('Cenário 2: solicitação válida com dois itens, protocolo e histórico inicial', async ({ page }, info) => {
      const d = dados[projeto(info)];
      await entrar(page, d.morador.email);
      const menu = await itensDoMenu(page);
      expect(menu).toContain('Solicitações');
      expect(menu).not.toContain('Indicadores');
      expect(menu).not.toContain('Materiais');

      await navegar(page, 'Consultar pontos de coleta');
      await page.getByLabel('Município').fill(d.ponto.municipio);
      await page.getByRole('button', { name: 'Buscar', exact: true }).click();
      await page.getByRole('button', { name: `Ver detalhes de ${d.ponto.nome}`, exact: true }).click();
      await page.getByRole('button', { name: 'Solicitar recolhimento', exact: true }).click();
      await page.getByRole('radio', { name: /Rua do Aceite/ }).click();
      await escolherMaterial(page, 1, d.papel, 'kg');
      await page.getByLabel(/^Quantidade estimada 1/).fill('2,5');
      await page.getByRole('button', { name: 'Adicionar material', exact: true }).click();
      await escolherMaterial(page, 2, d.plastico, 'un.');
      await page.getByLabel(/^Quantidade estimada 2/).fill('6');
      await foto(page, `aceite-2-formulario-${projeto(info)}`);
      await page.getByRole('button', { name: 'Enviar solicitação', exact: true }).click();
      await expect(page.getByText('Solicitação criada.', { exact: true })).toBeVisible();
      const protocolo = (await page.getByText(/^Protocolo CS-/).first().innerText()).replace('Protocolo ', '');
      await expect(page.getByText(/Situação · SOLICITADA/)).toBeVisible();
      await foto(page, `aceite-2-protocolo-${projeto(info)}`);

      const lista = await api('GET', '/solicitacoes?size=100', undefined, d.morador.token);
      expect(lista.totalElements).toBe(1);
      d.solicitacoes.A = { id: lista.content[0].id, protocolo };
      expect(lista.content[0].protocolo).toBe(protocolo);

      await abrirSolicitacao(page, protocolo);
      await expect(page.getByText('Solicitada', { exact: true }).first()).toBeVisible();
      await expect(page.getByText(`${d.papel.nome} (kg)`, { exact: true }).first()).toBeVisible();
      await expect(page.getByText(`${d.plastico.nome} (un.)`, { exact: true }).first()).toBeVisible();
      await foto(page, `aceite-2-historico-${projeto(info)}`, cartao(page, 'Histórico'));
      const lida = await detalhe(d, d.solicitacoes.A.id, d.morador.token);
      expect(lida.itens).toHaveLength(2);
      expect(lida.historico).toHaveLength(1);
    });

    test('Cenário 3: material incompatível mostra o erro e não grava nada', async ({ page }, info) => {
      const d = dados[projeto(info)];
      await api('PUT', `/pontos/${d.ponto.id}/materiais/${d.vidro.id}`, {});
      await entrar(page, d.morador.email);
      await navegar(page, 'Consultar pontos de coleta');
      await page.getByLabel('Município').fill(d.ponto.municipio);
      await page.getByRole('button', { name: 'Buscar', exact: true }).click();
      await page.getByRole('button', { name: `Ver detalhes de ${d.ponto.nome}`, exact: true }).click();
      await page.getByRole('button', { name: 'Solicitar recolhimento', exact: true }).click();
      await page.getByRole('radio', { name: /Rua do Aceite/ }).click();
      await escolherMaterial(page, 1, d.papel, 'kg');
      await page.getByLabel(/^Quantidade estimada 1/).fill('1');
      await page.getByRole('button', { name: 'Adicionar material', exact: true }).click();
      await escolherMaterial(page, 2, d.vidro, 'kg');
      await page.getByLabel(/^Quantidade estimada 2/).fill('1');

      // O ponto deixa de aceitar o vidro depois que o formulário foi carregado.
      await api('DELETE', `/pontos/${d.ponto.id}/materiais/${d.vidro.id}`);
      await page.getByRole('button', { name: 'Enviar solicitação', exact: true }).click();
      await expect(page.getByText(new RegExp(`O ponto não aceita o material ${d.vidro.nome}`))).toBeVisible();
      await foto(page, `aceite-3-material-incompativel-${projeto(info)}`, page.getByText(/O ponto não aceita o material/).locator('..'));
      expect((await api('GET', '/solicitacoes?size=100', undefined, d.morador.token)).totalElements).toBe(1);

      // Quantidade acima do limite do vínculo: o mesmo erro de compatibilidade, também sem gravar.
      await page.getByRole('button', { name: 'Remover item 2', exact: true }).click();
      await page.getByRole('button', { name: 'Adicionar material', exact: true }).click();
      await escolherMaterial(page, 2, d.plastico, 'un.');
      await page.getByLabel(/^Quantidade estimada 2/).fill('9');
      await expect(page.getByText('Máximo de 8 un. por solicitação.')).toBeVisible();
      await page.getByRole('button', { name: 'Enviar solicitação', exact: true }).click();
      await expect(page.getByText(/excede o limite de 8/)).toBeVisible();
      await foto(page, `aceite-3-acima-do-limite-${projeto(info)}`, page.getByText(/excede o limite de 8/).locator('..'));
      const depois = await api('GET', '/solicitacoes?size=100', undefined, d.morador.token);
      expect(depois.totalElements).toBe(1);
      expect((await detalhe(d, d.solicitacoes.A.id, d.morador.token)).historico).toHaveLength(1);
    });

    test('Cenário 4: agendamento no passado é rejeitado e a solicitação continua SOLICITADA', async ({ page }, info) => {
      const d = dados[projeto(info)];
      await entrar(page, d.operador.email);
      await abrirSolicitacao(page, d.solicitacoes.A.protocolo);
      await page.getByRole('button', { name: 'Agendar recolhimento', exact: true }).click();
      await page.getByLabel(/^Data do recolhimento/).fill('01012026');
      await page.getByLabel(/^Hora/).fill('1000');
      await page.getByRole('button', { name: 'Confirmar agendamento', exact: true }).click();
      await expect(page.getByText('Escolha uma data e hora futuras.', { exact: true })).toBeVisible();
      await foto(page, `aceite-4-data-passada-${projeto(info)}`);

      const antes = await detalhe(d, d.solicitacoes.A.id);
      const recusa = await chamarApi('POST', `/solicitacoes/${antes.id}/agendamento`,
        { versao: antes.versao, agendadaPara: '2026-01-01T10:00:00-03:00' }, d.operador.token);
      expect(recusa.status).toBe(400);
      expect(recusa.corpo.errosCampos.map((c: any) => c.campo)).toContain('agendadaPara');
      const depois = await detalhe(d, antes.id);
      expect(depois.situacao).toBe('SOLICITADA');
      expect(depois.versao).toBe(antes.versao);
      expect(depois.historico).toHaveLength(1);
    });

    test('Cenário 5: agendar, iniciar e concluir com quantidades efetivas e histórico completo', async ({ page }, info) => {
      const d = dados[projeto(info)];
      await entrar(page, d.operador.email);
      await abrirSolicitacao(page, d.solicitacoes.A.protocolo);
      await agendarPelaTela(page, 2);
      await iniciarPelaTela(page);

      await page.getByRole('button', { name: 'Concluir recolhimento', exact: true }).click();
      await page.getByLabel(exato(`${d.papel.nome} (kg)`)).fill('0');
      await page.getByLabel(exato(`${d.plastico.nome} (un.)`)).fill('0');
      await page.getByRole('button', { name: 'Confirmar conclusão', exact: true }).click();
      await expect(page.getByText('Pelo menos um material precisa ter quantidade maior que zero.')).toBeVisible();
      await foto(page, `aceite-5-todos-zero-${projeto(info)}`);
      await page.getByLabel(exato(`${d.papel.nome} (kg)`)).fill('2,5');
      await page.getByLabel(exato(`${d.plastico.nome} (un.)`)).fill('4');
      await page.getByRole('button', { name: 'Confirmar conclusão', exact: true }).click();
      await expect(page.getByText(/^Recolhimento concluído em/)).toBeVisible();

      for (const titulo of ['Solicitada', 'Solicitada → Agendada', 'Agendada → Em recolhimento', 'Em recolhimento → Concluída']) {
        await expect(page.getByText(titulo, { exact: true }).first()).toBeVisible();
      }
      await expect(page.getByText('2,5 kg', { exact: true }).first()).toBeVisible();
      await expect(page.getByText('4 un.', { exact: true }).first()).toBeVisible();
      await foto(page, `aceite-5-concluida-${projeto(info)}`);
      await foto(page, `aceite-5-historico-${projeto(info)}`, cartao(page, 'Histórico'));
      const lida = await detalhe(d, d.solicitacoes.A.id);
      expect(lida.situacao).toBe('CONCLUIDA');
      expect(lida.historico).toHaveLength(4);
      expect(lida.itens.map((i: any) => i.quantidadeEfetiva).sort()).toEqual([2.5, 4]);
    });

    test('Cenário 6: cancelar agendada e rejeitar reabertura ou conclusão de situação final', async ({ page }, info) => {
      const d = dados[projeto(info)];
      d.solicitacoes.B = await solicitar(d, [[d.papel, 1]]);
      await entrar(page, d.operador.email);
      await abrirSolicitacao(page, d.solicitacoes.B.protocolo);
      await agendarPelaTela(page, 2);
      await page.getByRole('button', { name: 'Cancelar solicitação', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Confirmar cancelamento', exact: true })).toBeDisabled();
      await page.getByLabel('Motivo').fill('Solicitação duplicada');
      await page.getByRole('button', { name: 'Confirmar cancelamento', exact: true }).click();
      await expect(page.getByText(/^Solicitação cancelada\./)).toBeVisible();
      await expect(page.getByText('Agendada → Cancelada', { exact: true })).toBeVisible();
      await expect(page.getByText('Solicitação duplicada', { exact: true })).toBeVisible();
      for (const acao of ['Iniciar recolhimento', 'Reagendar', 'Concluir recolhimento', 'Cancelar solicitação', 'Agendar recolhimento']) {
        await expect(page.getByRole('button', { name: acao, exact: true })).toHaveCount(0);
      }
      await foto(page, `aceite-6-cancelada-${projeto(info)}`);
      await foto(page, `aceite-6-historico-${projeto(info)}`, cartao(page, 'Histórico'));

      // A API também recusa qualquer tentativa de reabrir ou concluir.
      const atual = await detalhe(d, d.solicitacoes.B.id);
      const futuro = new Date(Date.now() + 3 * 86400000).toISOString();
      for (const [acao, corpo] of [
        ['inicio', {}], ['agendamento', { agendadaPara: futuro }], ['reagendamento', { agendadaPara: futuro, motivo: 'Reabrir' }],
        ['cancelamento', { motivo: 'De novo' }], ['conclusao', { itens: [{ materialId: d.papel.id, quantidadeEfetiva: 1 }] }],
      ] as const) {
        const resposta = await chamarApi('POST', `/solicitacoes/${atual.id}/${acao}`, { versao: atual.versao, ...corpo }, d.operador.token);
        expect(resposta.status, acao).toBe(409);
        expect(resposta.corpo.codigo, acao).toBe('TRANSICAO_INVALIDA');
      }
      const depois = await detalhe(d, atual.id);
      expect(depois.situacao).toBe('CANCELADA');
      expect(depois.versao).toBe(atual.versao);
    });

    test('Cenário 7: falha de execução e reagendamento preservando a tentativa anterior', async ({ page }, info) => {
      const d = dados[projeto(info)];
      d.solicitacoes.C = await solicitar(d, [[d.papel, 1]]);
      await entrar(page, d.operador.email);
      await abrirSolicitacao(page, d.solicitacoes.C.protocolo);
      await agendarPelaTela(page, 2);
      await iniciarPelaTela(page);
      await page.getByRole('button', { name: 'Registrar tentativa sem sucesso', exact: true }).click();
      await page.getByLabel(/^Data da nova tentativa/).fill(dataEm(3));
      await page.getByLabel(/^Hora/).fill('0900');
      await page.getByLabel(/^Motivo/).fill('Portão fechado e ninguém atendeu');
      await page.getByRole('button', { name: 'Registrar tentativa', exact: true }).click();
      await expect(page.getByText(/^Tentativa sem sucesso registrada\./)).toBeVisible();
      await expect(page.getByText('1ª tentativa sem sucesso', { exact: true })).toBeVisible();

      await page.getByRole('button', { name: 'Reagendar', exact: true }).click();
      await page.getByLabel(/^Nova data/).fill(dataEm(4));
      await page.getByLabel(/^Hora/).fill('1430');
      await page.getByLabel(/^Motivo/).fill('Ajuste de rota da equipe');
      await page.getByRole('button', { name: 'Confirmar reagendamento', exact: true }).click();
      await expect(page.getByText(/^Recolhimento reagendado para/)).toBeVisible();

      await page.getByRole('button', { name: 'Atualizar detalhe', exact: true }).click();
      await expect(page.getByText('Portão fechado e ninguém atendeu', { exact: true })).toBeVisible();
      await expect(page.getByText('Reagendada', { exact: true })).toBeVisible();
      await expect(page.getByText('Ajuste de rota da equipe', { exact: true })).toBeVisible();
      await expect(page.getByText(/^Horário anterior · /).first()).toBeVisible();
      await foto(page, `aceite-7-historico-${projeto(info)}`, cartao(page, 'Histórico'));
      const lida = await detalhe(d, d.solicitacoes.C.id);
      expect(lida.situacao).toBe('AGENDADA');
      expect(lida.historico.filter((e: any) => e.situacaoAnterior === 'EM_RECOLHIMENTO')).toHaveLength(1);
      expect(lida.historico).toHaveLength(5);
    });

    test('Cenário 8 (antes do reinício): indicadores sem misturar unidades', async ({ page }, info) => {
      const d = dados[projeto(info)];
      await entrar(page);
      const antes = await tirarFotografia(d);
      expect(antes.grupos.map((g) => `${g.nome}|${g.unidade}|${g.quantidadeEfetiva}`).sort()).toEqual([
        `${d.papel.nome}|KG|2.5`, `${d.plastico.nome}|UNIDADE|4`,
      ].sort());
      await conferirIndicadoresNaTela(page, antes.grupos);
      await foto(page, `aceite-8-indicadores-${projeto(info)}`, cartao(page, 'Solicitações por situação').locator('..'));
      await foto(page, `aceite-8-recolhimentos-${projeto(info)}`, cartao(page, 'Recolhimentos por material').locator('..'));
      await guardarEstado(info, antes);
    });
  }

  if (fase === '' || fase === 'depois') {
    test('Cenário 8 (depois do reinício): dados persistidos e indicadores iguais', async ({ page }, info) => {
      const guardado = (await estadoAnterior())[projeto(info)];
      expect(guardado, 'Rode a fase "antes" antes da fase "depois".').toBeTruthy();
      const d: Dados = { ...guardado, morador: { ...guardado.morador, token: await autenticar(guardado.morador.email) },
        operador: { ...guardado.operador, token: await autenticar(guardado.operador.email) } };
      dados[projeto(info)] = d;

      const depois = await tirarFotografia(d);
      expect(depois).toEqual(guardado.fotografia);
      expect(depois.solicitacoes).toMatchObject({
        A: { situacao: 'CONCLUIDA', eventos: 4 }, B: { situacao: 'CANCELADA', eventos: 3 }, C: { situacao: 'AGENDADA', eventos: 5 },
      });
      await entrar(page);
      await conferirIndicadoresNaTela(page, depois.grupos);
      await foto(page, `aceite-8-depois-do-reinicio-${projeto(info)}`, cartao(page, 'Recolhimentos por material').locator('..'));

      // O morador e o operador continuam entrando e o histórico completo continua na tela.
      const operador = await page.context().browser()!.newContext({ baseURL: info.project.use.baseURL, viewport: info.project.use.viewport,
        isMobile: info.project.use.isMobile, hasTouch: info.project.use.hasTouch });
      const pagina = await operador.newPage();
      await entrar(pagina, d.operador.email);
      await abrirSolicitacao(pagina, d.solicitacoes.A.protocolo);
      for (const titulo of ['Solicitada', 'Solicitada → Agendada', 'Agendada → Em recolhimento', 'Em recolhimento → Concluída']) {
        await expect(pagina.getByText(titulo, { exact: true }).first()).toBeVisible();
      }
      await foto(pagina, `aceite-8-historico-persistido-${projeto(info)}`, cartao(pagina, 'Histórico'));
      await operador.close();
    });
  }
});

test.describe('Aceite: integração, teclado, rede e troca de ator', () => {
  test.describe.configure({ mode: 'serial' });
  test.skip(fase === 'depois', 'cenários extras rodam só antes do reinício');
  test.beforeAll(prepararAdmin);

  test('versão desatualizada: conflito, releitura e proteção contra envio duplicado', async ({ page }, info) => {
    const d = dados[projeto(info)];
    d.solicitacoes.D = await solicitar(d, [[d.papel, 1]]);
    const agendada = await api('POST', `/solicitacoes/${d.solicitacoes.D.id}/agendamento`,
      { versao: 0, agendadaPara: new Date(Date.now() + 2 * 86400000).toISOString() }, d.operador.token);
    await entrar(page, d.operador.email);
    await abrirSolicitacao(page, d.solicitacoes.D.protocolo);
    await expect(page.getByText(`Versão ${agendada.versao}`, { exact: false }).first()).toBeVisible();

    // Outra sessão reagenda enquanto esta tela continua com a versão antiga.
    await api('POST', `/solicitacoes/${d.solicitacoes.D.id}/reagendamento`,
      { versao: agendada.versao, agendadaPara: new Date(Date.now() + 5 * 86400000).toISOString(), motivo: 'Outra sessão' }, d.operador.token);
    const inicios: string[] = [];
    page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/inicio')) inicios.push(r.url()); });
    await page.getByRole('button', { name: 'Iniciar recolhimento', exact: true }).click();
    await page.getByRole('button', { name: 'Iniciar recolhimento', exact: true }).last().click();
    await expect(page.getByText(/Outra pessoa alterou esta solicitação/)).toBeVisible();
    await expect(page.getByText(/Nada foi gravado/)).toBeVisible();
    await foto(page, `aceite-9-conflito-${projeto(info)}`);
    expect((await detalhe(d, d.solicitacoes.D.id)).situacao).toBe('AGENDADA');
    await page.getByRole('button', { name: 'Reler solicitação', exact: true }).click();
    await expect(page.getByText(/o agendamento agora é/)).toBeVisible();
    await foto(page, `aceite-9-releitura-${projeto(info)}`);

    // Com a versão nova, um clique duplo no botão de confirmar envia uma única requisição.
    inicios.length = 0;
    await page.getByRole('button', { name: 'Iniciar recolhimento', exact: true }).click();
    await page.getByRole('button', { name: 'Iniciar recolhimento', exact: true }).last().dblclick();
    await expect(page.getByText(/^Recolhimento iniciado\./)).toBeVisible();
    expect(inicios).toHaveLength(1);
    const lida = await detalhe(d, d.solicitacoes.D.id);
    expect(lida.situacao).toBe('EM_RECOLHIMENTO');
    expect(lida.historico.filter((e: any) => e.situacaoNova === 'EM_RECOLHIMENTO')).toHaveLength(1);
  });

  test('teclado: menu, diálogo de confirmação e formulário de acesso', async ({ page }, info) => {
    const d = dados[projeto(info)];
    await page.goto('/conta');
    const hamburguer = page.getByRole('button', { name: 'Abrir menu', exact: true });
    if (await hamburguer.isVisible()) {
      await hamburguer.focus();
      await page.keyboard.press('Enter');
      await expect(page.getByLabel('Navegar para Início', { exact: true })).toBeVisible();
      await aguardarFocoNaJanela(page);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('button', { name: 'Fechar menu' }).first()).toBeHidden();
    }
    await page.getByLabel('E-mail').focus();
    await page.keyboard.type(d.operador.email);
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Senha')).toBeFocused();
    await page.keyboard.type(senha!);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Sair da conta', exact: true })).toBeVisible();

    // Diálogo de confirmação: abre pelo teclado, o foco vai para o motivo, o Esc fecha, devolve o foco ao botão e nada muda.
    const agendada = await solicitar(d, [[d.papel, 1]]);
    await api('POST', `/solicitacoes/${agendada.id}/agendamento`, { versao: 0, agendadaPara: new Date(Date.now() + 2 * 86400000).toISOString() }, d.operador.token);
    await abrirSolicitacao(page, agendada.protocolo);
    const cancelar = page.getByRole('button', { name: 'Cancelar solicitação', exact: true });
    await cancelar.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Motivo')).toBeFocused();
    await expect(page.getByRole('button', { name: 'Confirmar cancelamento', exact: true })).toBeDisabled();
    await foto(page, `aceite-9-dialogo-${projeto(info)}`);
    await page.keyboard.press('Escape');
    await expect(page.getByLabel('Motivo')).toBeHidden();
    await expect(cancelar).toBeFocused();
    expect((await detalhe(d, agendada.id)).situacao).toBe('AGENDADA');
  });

  test('estados de rede: falha ao carregar, aviso e nova tentativa', async ({ page }, info) => {
    const d = dados[projeto(info)];
    await entrar(page);
    await page.route('**/indicadores/**', (rota) => rota.abort('failed'));
    await navegar(page, 'Indicadores');
    await expect(page.getByText(/Não foi possível conectar à API/).first()).toBeVisible();
    await foto(page, `aceite-9-rede-${projeto(info)}`);
    await page.unroute('**/indicadores/**');
    await page.getByRole('button', { name: 'Tentar novamente', exact: true }).first().click();
    await expect(page.getByLabel(/^Concluída: \d+$/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Recolhimentos por material', exact: true })).toBeVisible();

    // A lista de solicitações também avisa e se recupera.
    await entrar(page, d.operador.email);
    await page.route('**/solicitacoes?**', (rota) => rota.abort('failed'));
    await navegar(page, 'Solicitações');
    await expect(page.getByText(/Não foi possível conectar à API/).first()).toBeVisible();
    await page.unroute('**/solicitacoes?**');
    await page.getByRole('button', { name: 'Tentar novamente', exact: true }).first().click();
    await expect(page.getByRole('button', { name: `Ver detalhe de ${d.solicitacoes.A.protocolo}`, exact: true })).toBeVisible();
  });

  test('troca de ator: cada perfil vê só o que é seu, sem restos da sessão anterior', async ({ page }, info) => {
    const d = dados[projeto(info)];
    await entrar(page, d.morador.email);
    expect(await itensDoMenu(page)).not.toContain('Indicadores');
    await navegar(page, 'Solicitações');
    await expect(page.getByRole('button', { name: `Ver detalhe de ${d.solicitacoes.A.protocolo}`, exact: true })).toBeVisible();

    await navegar(page, 'Conta');
    await page.getByRole('button', { name: 'Sair da conta', exact: true }).click();
    await page.getByRole('button', { name: 'Sair', exact: true }).click();
    await expect(page.getByLabel(/^E-mail/)).toBeVisible();
    expect(await itensDoMenu(page)).not.toContain('Solicitações');

    await page.getByLabel(/^E-mail/).fill(d.operador.email);
    await page.getByLabel(/^Senha/).fill(senha!);
    await page.getByRole('button', { name: 'Entrar na conta', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Sair da conta', exact: true })).toBeVisible();
    const menuOperador = await itensDoMenu(page);
    expect(menuOperador).toContain('Solicitações');
    expect(menuOperador).not.toContain('Indicadores');
    expect(menuOperador).not.toContain('Materiais');
    await navegar(page, 'Solicitações');
    await expect(page.getByRole('button', { name: `Ver detalhe de ${d.solicitacoes.A.protocolo}`, exact: true })).toBeVisible();
    await foto(page, `aceite-9-troca-de-ator-${projeto(info)}`);

    // Um operador sem vínculo com o ponto não enxerga a solicitação.
    const semVinculo = await api('POST', '/operadores', { nome: 'Operador sem vínculo', email: `sem-vinculo-${stamp}-${projeto(info)}@example.org` });
    await api('POST', '/usuarios', { email: semVinculo.email, senha, role: 'OPERADOR', operadorId: semVinculo.id });
    const token = await autenticar(semVinculo.email);
    expect((await chamarApi('GET', `/solicitacoes/${d.solicitacoes.A.id}`, undefined, token)).status).toBe(404);
  });
});
