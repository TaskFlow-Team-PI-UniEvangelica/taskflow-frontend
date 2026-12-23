import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OrganizationContext } from '../../context/OrganizationContextObject';
import EditTasks from './EditTasks';

vi.mock('react-oidc-context', () => ({
  useAuth: () => ({ user: { access_token: 'token-de-teste' } }),
}));

const API = import.meta.env.VITE_API_URL;
const usuario = { id: 1, nome: 'Ana' };
const tarefa = {
  id: 7,
  taskNumber: 3,
  titulo: 'Revisar protótipo',
  descricao: 'Detalhes',
  prioridade: 'media',
  prazo: '2026-12-30',
  status: 'pendente',
  criadorId: 1,
  idsResponsaveis: [1],
};

let tarefasNaApi;
let respostaDoDelete;

function respostaJson(corpo, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
}

function renderizar(organizacao) {
  return render(
    <MemoryRouter>
      <OrganizationContext.Provider value={{ currentOrg: organizacao, currentUser: usuario }}>
        <EditTasks />
      </OrganizationContext.Provider>
    </MemoryRouter>,
  );
}

async function abrirConfirmacaoDeExclusao() {
  const seletor = await screen.findByRole('combobox', { name: /tarefa/i });
  await screen.findByRole('option', { name: '3 - Revisar protótipo' });
  await userEvent.selectOptions(seletor, '7');
  await userEvent.click(await screen.findByRole('button', { name: /Excluir Tarefa/ }));
  return screen.findByRole('dialog', { name: /Excluir tarefa/ });
}

describe('EditTasks: confirmação de exclusão', () => {
  beforeEach(() => {
    tarefasNaApi = [tarefa];
    respostaDoDelete = () => new Response(null, { status: 204 });
    vi.stubGlobal('fetch', vi.fn(async (url, opcoes = {}) => {
      if (opcoes.method === 'DELETE') {
        tarefasNaApi = [];
        return respostaDoDelete();
      }
      if (String(url).startsWith(`${API}/task?organizationId=`)) return respostaJson(tarefasNaApi);
      if (String(url).endsWith('/members')) return respostaJson([{ id: 1, nome: 'Ana' }]);
      return respostaJson([]); // históricos e demais consultas auxiliares
    }));
  });

  const chamadasDelete = () => fetch.mock.calls.filter(([, opcoes]) => opcoes?.method === 'DELETE');

  it('mostra a tarefa na confirmação e "Cancelar" não chama a API', async () => {
    renderizar({ id: 1, myRole: 'OWNER' });
    const dialogo = await abrirConfirmacaoDeExclusao();

    expect(dialogo).toHaveTextContent('"3 - Revisar protótipo"');
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('dialog', { name: /Excluir tarefa/ })).not.toBeInTheDocument();
    expect(chamadasDelete()).toHaveLength(0);
  });

  it('"Excluir" envia DELETE com o token e mostra o sucesso', async () => {
    renderizar({ id: 1, myRole: 'OWNER' });
    const dialogo = await abrirConfirmacaoDeExclusao();

    await userEvent.click(within(dialogo).getByRole('button', { name: 'Excluir' }));

    await waitFor(() => expect(chamadasDelete()).toHaveLength(1));
    const [url, opcoes] = chamadasDelete()[0];
    expect(url).toBe(`${API}/task/7`);
    expect(opcoes.headers.Authorization).toBe('Bearer token-de-teste');
    expect(await screen.findByText('Tarefa excluída com sucesso.')).toBeInTheDocument();
  });

  it('mostra a mensagem da API quando a exclusão é recusada (403)', async () => {
    respostaDoDelete = () => respostaJson({ detail: 'Sem permissão para excluir.' }, 403);
    renderizar({ id: 1, myRole: 'OWNER' });
    const dialogo = await abrirConfirmacaoDeExclusao();

    await userEvent.click(within(dialogo).getByRole('button', { name: 'Excluir' }));

    expect(await screen.findByText('Sem permissão para excluir.')).toBeInTheDocument();
  });

  it('membro sem permissão de excluir não vê o botão de exclusão', async () => {
    renderizar({ id: 1, myRole: 'MEMBER', membersCanDeleteTasks: false, membersCanDeleteOwnTasks: false });
    const seletor = await screen.findByRole('combobox', { name: /tarefa/i });
    await screen.findByRole('option', { name: '3 - Revisar protótipo' });
    await userEvent.selectOptions(seletor, '7');

    expect(screen.queryByRole('button', { name: /Excluir Tarefa/ })).not.toBeInTheDocument();
  });
});
