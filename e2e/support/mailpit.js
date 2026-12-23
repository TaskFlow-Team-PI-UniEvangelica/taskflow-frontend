import { expect } from '@playwright/test';
import { MAILPIT_URL } from './ambiente';

/** Espera o e-mail de confirmação chegar ao Mailpit e devolve o link de verificação do Keycloak. */
export async function linkDeConfirmacao(request, email) {
  let link = null;
  await expect.poll(async () => {
    const busca = await request.get(`${MAILPIT_URL}/api/v1/search`, { params: { query: `to:"${email}"` } });
    const mensagens = (await busca.json()).messages ?? [];
    if (mensagens.length === 0) return null;
    const mensagem = await (await request.get(`${MAILPIT_URL}/api/v1/message/${mensagens[0].ID}`)).json();
    const encontrado = mensagem.HTML.match(/href="([^"]*login-actions\/action-token[^"]*)"/);
    link = encontrado ? encontrado[1].replaceAll('&amp;', '&') : null;
    return link;
  }, { message: `e-mail de confirmação para ${email}`, timeout: 30_000 }).not.toBeNull();
  return link;
}
