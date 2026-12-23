import { expect, test } from '@playwright/test';
import { emailUnico, senhaAleatoria } from './support/ambiente';
import { colunaDoKanban, criarOrganizacao, criarTarefa } from './support/acoes';
import { criarUsuarioVerificado } from './support/keycloakAdmin';
import { auditar, bloqueantes, gravarRelatorio } from './support/acessibilidade';

// Sem animações: a landing revela o conteúdo com transição de opacidade, e o axe mediria cores no meio dela.
// A aplicação respeita prefers-reduced-motion, então todo o conteúdo aparece já no estado final.
test.use({ reducedMotion: 'reduce' });

test('jornada 4: acessibilidade das telas principais (WCAG 2.1 AA, axe-core)', async ({ page, request }, testInfo) => {
  const usuario = { nome: 'Helena', sobrenome: 'Acessibilidade', email: emailUnico('a11y'), senha: senhaAleatoria() };
  const titulo = 'Conferir acessibilidade';
  const auditorias = [];

  /** Prepara a tela e só então audita, para medir o estado que o usuário vê. */
  async function tela(nome, preparar) {
    await test.step(nome, async () => {
      await preparar();
      auditorias.push(await auditar(page, testInfo, nome));
    });
  }

  await criarUsuarioVerificado(request, usuario);

  try {
    await tela('Landing page', async () => {
      await page.goto('/');
      await expect(page.getByRole('button', { name: 'Já tenho conta' })).toBeVisible();
    });

    await tela('Cadastro (Keycloak)', async () => {
      await page.getByRole('button', { name: 'Começar agora' }).click();
      await expect(page.getByPlaceholder('voce@exemplo.com')).toBeVisible();
    });

    await tela('Login (Keycloak)', async () => {
      await page.goto('/');
      await page.getByRole('button', { name: 'Já tenho conta' }).click();
      await expect(page.getByPlaceholder('Insira seu email')).toBeVisible();
    });

    await test.step('entrar e preparar organização e tarefa', async () => {
      await page.getByPlaceholder('Insira seu email').fill(usuario.email);
      await page.locator('#password').fill(usuario.senha);
      await page.getByRole('button', { name: 'Login' }).click();
      await expect(page).toHaveURL(/\/dashboard$/);
      await criarOrganizacao(page, `E2E Acessibilidade ${Date.now()}`);
      // Uma tarefa por prioridade, para auditar as três etiquetas
      await criarTarefa(page, { titulo });
      await criarTarefa(page, { titulo: 'Atualizar planilha', prioridade: 'media' });
      await criarTarefa(page, { titulo: 'Arquivar e-mails', prioridade: 'baixa' });
    });

    await tela('Dashboard', async () => {
      await page.getByRole('link', { name: 'Dashboard' }).click();
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.getByText('Pendentes').first()).toBeVisible();
    });

    await tela('Quadro Kanban', async () => {
      await page.getByRole('link', { name: 'Quadro Kanban' }).click();
      await expect(page.getByText(`1 - ${titulo}`)).toBeVisible();
    });

    await tela('Histórico da tarefa (modal)', async () => {
      // Uma mudança de status gera no histórico os valores antigo e novo, que também são auditados
      const atualizacao = page.waitForResponse((r) => r.url().endsWith('/status') && r.request().method() === 'PATCH');
      await page.getByText(`1 - ${titulo}`).dragTo(colunaDoKanban(page, 'Em Andamento'));
      expect((await atualizacao).status()).toBe(204);
      await colunaDoKanban(page, 'Em Andamento').getByTitle('Ver histórico de alterações').click();
      await expect(page.getByText('Em Andamento').last()).toBeVisible();
      await expect(page.getByText(/hist[óo]rico/i).last()).toBeVisible();
    });

    await tela('Criar Tarefas', async () => {
      await page.keyboard.press('Escape');
      await page.goto('/tasks');
      await expect(page.getByPlaceholder('Defina o objetivo principal...')).toBeVisible();
    });

    await tela('Editar Tarefas', async () => {
      await page.getByRole('link', { name: 'Editar Tarefas' }).click();
      const seletor = page.locator('select').filter({ has: page.getByRole('option', { name: 'Escolha uma tarefa para editar' }) });
      await seletor.selectOption({ label: `1 - ${titulo}` });
      await expect(page.getByRole('button', { name: 'Excluir Tarefa' })).toBeVisible();
    });

    await tela('Organizações', async () => {
      await page.getByRole('link', { name: 'Organizações' }).click();
      await expect(page.getByRole('button', { name: 'Nova Organização' })).toBeVisible();
    });

    await tela('Equipe', async () => {
      await page.getByRole('link', { name: 'Equipe' }).click();
      await expect(page.getByRole('button', { name: 'Convidar Membro' })).toBeVisible();
    });

    await tela('Convidar Membro (modal)', async () => {
      await page.getByRole('button', { name: 'Convidar Membro' }).click();
      await expect(page.getByPlaceholder('exemplo@email.com')).toBeVisible();
    });

    await tela('Perfil (modal)', async () => {
      await page.getByRole('button', { name: 'Cancelar' }).click();
      await page.getByText(usuario.nome, { exact: true }).first().click();
      await expect(page.getByRole('heading', { level: 2, name: `${usuario.nome} ${usuario.sobrenome}` })).toBeVisible();
    });
  } finally {
    // O relatório é gravado mesmo se uma tela falhar no caminho
    if (auditorias.length) gravarRelatorio(auditorias);
  }

  for (const auditoria of auditorias) {
    const graves = bloqueantes(auditoria).map((v) => `${v.gravidade}: ${v.regra} (${v.ocorrencias})`);
    expect.soft(graves, `${auditoria.tela}: violações críticas ou sérias`).toEqual([]);
  }
});
