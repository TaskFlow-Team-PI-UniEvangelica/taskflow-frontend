import { expect } from '@playwright/test';
import { API_URL } from './ambiente';

/** Entra pela landing page ("Já tenho conta"), preenchendo o login do Keycloak se a sessão SSO não existir. */
export async function entrar(page, { email, senha }) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Já tenho conta' }).click();
  const campoEmail = page.getByPlaceholder('Insira seu email');
  await expect(campoEmail.or(page.getByText('Bem-vindo,'))).toBeVisible();
  if (await campoEmail.isVisible()) {
    await campoEmail.fill(email);
    await page.locator('#password').fill(senha);
    await page.getByRole('button', { name: 'Login' }).click();
  }
  await expect(page).toHaveURL(/\/dashboard$/);
}

/** Cria uma organização pela tela de Organizações; ela passa a ser a selecionada. */
export async function criarOrganizacao(page, nome) {
  await page.getByRole('link', { name: 'Organizações' }).click();
  await page.getByRole('button', { name: 'Nova Organização' }).click();
  await page.getByPlaceholder('Ex: Minha Empresa').fill(nome);
  await page.getByRole('button', { name: 'Criar e Salvar' }).click();
  await expect(page.getByText(nome)).toBeVisible();
}

/** Cria uma tarefa pela tela Criar Tarefas, com o usuário atual como responsável. */
export async function criarTarefa(page, { titulo, prioridade = 'alta', prazo = '2030-12-31' }) {
  await page.getByRole('link', { name: 'Criar Tarefas' }).click();
  await page.getByPlaceholder('Defina o objetivo principal...').fill(titulo);
  await page.getByPlaceholder('Detalhes técnicos e requisitos...').fill('Criada pelo teste E2E');
  await page.getByRole('checkbox').first().check();
  await page.getByRole('combobox').first().selectOption(prioridade);
  await page.locator('input[type="date"]').fill(prazo);
  // Espera a API gravar a tarefa antes de seguir (evita consultar ou abrir o Kanban antes do POST terminar)
  const criacao = page.waitForResponse(
    (r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/task',
  );
  await page.getByRole('button', { name: 'Salvar Tarefa' }).click();
  expect((await criacao).status()).toBe(201);
  await expect(page.getByText('Tarefa criada com sucesso.')).toBeVisible();
}

/** Chama a API com o token da sessão da aba (o mesmo que o frontend usa). */
export async function chamarApiComoUsuario(page, caminho, metodo = 'GET') {
  return page.evaluate(async ({ url, metodo: m }) => {
    const chave = Object.keys(sessionStorage).find((k) => k.startsWith('oidc.user:'));
    const token = JSON.parse(sessionStorage.getItem(chave)).access_token;
    const resposta = await fetch(url, { method: m, headers: { Authorization: `Bearer ${token}` } });
    const texto = await resposta.text();
    return { status: resposta.status, corpo: texto ? JSON.parse(texto) : null };
  }, { url: `${API_URL}${caminho}`, metodo });
}

/** Coluna do Kanban pelo título (Pendentes, Em Andamento, Concluídas): título → cabeçalho → coluna. */
export function colunaDoKanban(page, titulo) {
  return page.getByText(titulo, { exact: true }).locator('xpath=../..');
}
