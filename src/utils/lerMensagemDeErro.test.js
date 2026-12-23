import { describe, expect, it } from 'vitest';
import { lerMensagemDeErro } from './lerMensagemDeErro';

const resposta = (corpo, contentType = 'application/problem+json') =>
  new Response(corpo, { status: 403, headers: { 'Content-Type': contentType } });

describe('lerMensagemDeErro', () => {
  it('usa o detail do ProblemDetail (RFC 9457)', async () => {
    const r = resposta(JSON.stringify({ title: 'Forbidden', detail: 'Sem permissão nesta organização.' }));
    await expect(lerMensagemDeErro(r, 'padrão')).resolves.toBe('Sem permissão nesta organização.');
  });

  it('usa message quando não há detail (compatibilidade)', async () => {
    const r = resposta(JSON.stringify({ message: 'Mensagem antiga' }), 'application/json');
    await expect(lerMensagemDeErro(r, 'padrão')).resolves.toBe('Mensagem antiga');
  });

  it('prefere detail a message quando os dois existem', async () => {
    const r = resposta(JSON.stringify({ detail: 'novo', message: 'antigo' }));
    await expect(lerMensagemDeErro(r, 'padrão')).resolves.toBe('novo');
  });

  it('usa o texto padrão quando o JSON não traz mensagem', async () => {
    const r = resposta(JSON.stringify({ title: 'Forbidden' }));
    await expect(lerMensagemDeErro(r, 'Texto padrão')).resolves.toBe('Texto padrão');
  });

  it('usa o texto padrão quando o corpo não é JSON', async () => {
    const r = resposta('<html>Bad Gateway</html>', 'text/html');
    await expect(lerMensagemDeErro(r, 'Texto padrão')).resolves.toBe('Texto padrão');
  });

  it('usa o texto padrão quando o corpo está vazio', async () => {
    await expect(lerMensagemDeErro(new Response(null, { status: 500 }), 'Texto padrão')).resolves.toBe('Texto padrão');
  });
});
