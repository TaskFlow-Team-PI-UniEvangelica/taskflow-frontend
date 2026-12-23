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
  });

  await test.step('o cadastro não entra automaticamente e a conta nova consegue entrar', async () => {
    // Por desenho, o app encerra a sessão aberta pelo cadastro. O destino é o login do Keycloak com o
    // aviso de conta criada e o e-mail preenchido; dependendo do tempo do redirecionamento, a pessoa
    // pode parar na landing page. Nos dois casos ela NÃO chega ao Dashboard sem fazer login.
    const avisoContaCriada = page.getByText('Conta criada com sucesso! Faça login para acessar o painel.');
    const jaTenhoConta = page.getByRole('button', { name: 'Já tenho conta' });
    await expect(avisoContaCriada.or(jaTenhoConta)).toBeVisible();
    await expect(page).not.toHaveURL(/\/dashboard/);

    if (await avisoContaCriada.isVisible()) {
      await expect(page.getByPlaceholder('Insira seu email')).toHaveValue(email);
      await page.locator('#password').fill(senha);
      await page.getByRole('button', { name: 'Login' }).click();
      await expect(page).toHaveURL(/\/dashboard$/);
    } else {
      await entrar(page, { email, senha });
    }
    await expect(page.getByText('Bem-vindo,')).toContainText('Erica');
  });

  await test.step('saída e nova entrada pela landing page', async () => {
    await page.getByText('Sair', { exact: true }).click();
    await page.getByRole('button', { name: 'Sair', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Já tenho conta' })).toBeVisible();
    await entrar(page, { email, senha });
  });
});
