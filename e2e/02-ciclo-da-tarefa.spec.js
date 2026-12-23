import { expect, test } from '@playwright/test';
import { emailUnico, senhaAleatoria } from './support/ambiente';
import { colunaDoKanban, criarOrganizacao, criarTarefa, entrar } from './support/acoes';
import { criarUsuarioVerificado } from './support/keycloakAdmin';

test('jornada 2: criar, mover no Kanban e excluir uma tarefa', async ({ page, request }) => {
  const usuario = { nome: 'Fabio', sobrenome: 'Jornada', email: emailUnico('tarefas'), senha: senhaAleatoria() };
  const organizacao = `E2E Tarefas ${Date.now()}`;
  const titulo = 'Revisar contrato';

  await criarUsuarioVerificado(request, usuario);
  await entrar(page, usuario);
  await criarOrganizacao(page, organizacao);
  await criarTarefa(page, { titulo });

  const card = page.getByText(`1 - ${titulo}`);

  await test.step('a tarefa aparece em Pendentes', async () => {
    await page.getByRole('link', { name: 'Quadro Kanban' }).click();
    await expect(colunaDoKanban(page, 'Pendentes').getByText(`1 - ${titulo}`)).toBeVisible();
  });

  await test.step('arrastar para Em Andamento muda o status e persiste após recarregar', async () => {
    const atualizacao = page.waitForResponse((r) => r.url().endsWith('/status') && r.request().method() === 'PATCH');
    await card.dragTo(colunaDoKanban(page, 'Em Andamento'));
    expect((await atualizacao).status()).toBe(204);
    await page.reload();
    await expect(colunaDoKanban(page, 'Em Andamento').getByText(`1 - ${titulo}`)).toBeVisible();
    await expect(colunaDoKanban(page, 'Pendentes').getByText(`1 - ${titulo}`)).toHaveCount(0);
  });

  await test.step('exclusão: "Cancelar" mantém a tarefa e "Excluir" remove', async () => {
    await page.getByRole('link', { name: 'Editar Tarefas' }).click();
    const seletor = page.locator('select').filter({ has: page.getByRole('option', { name: 'Escolha uma tarefa para editar' }) });
    await seletor.selectOption({ label: `1 - ${titulo}` });

    await page.getByRole('button', { name: 'Excluir Tarefa' }).click();
    const confirmacao = page.getByRole('dialog', { name: 'Excluir tarefa' });
    await expect(confirmacao).toContainText(`"1 - ${titulo}"`);
    await confirmacao.getByRole('button', { name: 'Cancelar' }).click();
    await expect(confirmacao).toBeHidden();

    await page.getByRole('button', { name: 'Excluir Tarefa' }).click();
    const exclusao = page.waitForResponse((r) => r.request().method() === 'DELETE');
    await confirmacao.getByRole('button', { name: 'Excluir', exact: true }).click();
    expect((await exclusao).status()).toBe(204);
    await expect(page.getByText('Tarefa excluída com sucesso.')).toBeVisible();

    await page.getByRole('link', { name: 'Quadro Kanban' }).click();
    await expect(page.getByText(`1 - ${titulo}`)).toHaveCount(0);
  });
});
