import { expect, test } from '@playwright/test';
import { emailUnico, senhaAleatoria } from './support/ambiente';
import { entrar } from './support/acoes';
import { linkDeConfirmacao } from './support/mailpit';

test('jornada 1: cadastro com confirmação de e-mail e acesso ao Dashboard', async ({ page, request }) => {
  const email = emailUnico('cadastro');
  const senha = senhaAleatoria();

  await test.step('cadastro pela landing page (formulário do Keycloak)', async () => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Começar agora' }).click();
    await page.getByPlaceholder('Seu nome').fill('Erica');
    await page.getByPlaceholder('Seu sobrenome').fill('Jornada');
    await page.getByPlaceholder('voce@exemplo.com').fill(email);
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(page.getByText('Verifique seu E-mail')).toBeVisible();
  });

  await test.step('confirmação pelo link recebido no Mailpit e definição da senha', async () => {
    await page.goto(await linkDeConfirmacao(request, email));
    await page.getByPlaceholder('Sua nova senha').fill(senha);
    await page.getByPlaceholder('Confirme a nova senha').fill(senha);
    await page.getByRole('button', { name: 'Salvar senha' }).click();
    // Por desenho, o cadastro não entra automaticamente: volta para a landing page
    await expect(page.getByRole('button', { name: 'Já tenho conta' })).toBeVisible();
  });

  await test.step('acesso com a conta nova', async () => {
    await entrar(page, { email, senha });
    await expect(page.getByText('Bem-vindo,')).toContainText('Erica');
  });
});
