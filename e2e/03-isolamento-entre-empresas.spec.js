import { expect, test } from '@playwright/test';
import { emailUnico, senhaAleatoria } from './support/ambiente';
import { chamarApiComoUsuario, criarOrganizacao, criarTarefa, entrar } from './support/acoes';
import { criarUsuarioVerificado } from './support/keycloakAdmin';

test('jornada 3: um usuário não acessa as tarefas de outra empresa', async ({ browser, request }) => {
  const ana = { nome: 'Gabi', sobrenome: 'EmpresaA', email: emailUnico('empresa-a'), senha: senhaAleatoria() };
  const bruno = { nome: 'Heitor', sobrenome: 'EmpresaB', email: emailUnico('empresa-b'), senha: senhaAleatoria() };
  const empresaA = `E2E Empresa A ${Date.now()}`;
  const empresaB = `E2E Empresa B ${Date.now()}`;
  await criarUsuarioVerificado(request, ana);
  await criarUsuarioVerificado(request, bruno);

  // Cada usuário em um contexto de navegador separado (cookies e storage próprios)
  const paginaA = await (await browser.newContext()).newPage();
  const paginaB = await (await browser.newContext()).newPage();

  let idEmpresaA;
  let idTarefaA;
  await test.step('usuária A cria a Empresa A com uma tarefa', async () => {
    await entrar(paginaA, ana);
    await criarOrganizacao(paginaA, empresaA);
    await criarTarefa(paginaA, { titulo: 'Planejamento confidencial' });
    const organizacoes = await chamarApiComoUsuario(paginaA, '/organization/me');
    idEmpresaA = organizacoes.corpo.find((o) => o.nome === empresaA).id;
    const tarefas = await chamarApiComoUsuario(paginaA, `/task?organizationId=${idEmpresaA}`);
    expect(tarefas.status).toBe(200);
    idTarefaA = tarefas.corpo[0].id;
  });

  await test.step('usuário B, da Empresa B, não vê a Empresa A na interface', async () => {
    await entrar(paginaB, bruno);
    await criarOrganizacao(paginaB, empresaB);
    await expect(paginaB.getByText(empresaA)).toHaveCount(0);
  });

  await test.step('a API recusa (403) as leituras e alterações de B sobre a Empresa A', async () => {
    expect((await chamarApiComoUsuario(paginaB, `/task?organizationId=${idEmpresaA}`)).status).toBe(403);
    expect((await chamarApiComoUsuario(paginaB, `/task/${idTarefaA}/history`)).status).toBe(403);
    expect((await chamarApiComoUsuario(paginaB, `/task/${idTarefaA}`, 'DELETE')).status).toBe(403);
  });

  await test.step('a tarefa de A continua intacta', async () => {
    const tarefas = await chamarApiComoUsuario(paginaA, `/task?organizationId=${idEmpresaA}`);
    expect(tarefas.corpo.map((t) => t.titulo)).toContain('Planejamento confidencial');
  });
});
