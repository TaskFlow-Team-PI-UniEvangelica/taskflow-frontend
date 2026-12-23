import { KEYCLOAK_URL, REALM } from './ambiente';

// Administrador do Keycloak de DESENVOLVIMENTO (valores do .env.example do backend; nunca de produção)
const ADMIN_USER = process.env.E2E_KC_ADMIN_USER ?? 'admin';
const ADMIN_PASSWORD = process.env.E2E_KC_ADMIN_PASSWORD ?? 'admin';

async function tokenDeAdmin(request) {
  const resposta = await request.post(`${KEYCLOAK_URL}/realms/master/protocol/openid-connect/token`, {
    form: { grant_type: 'password', client_id: 'admin-cli', username: ADMIN_USER, password: ADMIN_PASSWORD },
  });
  if (!resposta.ok()) throw new Error(`Keycloak admin: HTTP ${resposta.status()}`);
  return (await resposta.json()).access_token;
}

/**
 * Cria um usuário já verificado e com senha definitiva, para as jornadas que não testam o cadastro.
 * O cadastro pela interface (com e-mail de confirmação) é coberto pela jornada 1.
 */
export async function criarUsuarioVerificado(request, { nome, sobrenome, email, senha }) {
  const token = await tokenDeAdmin(request);
  const resposta = await request.post(`${KEYCLOAK_URL}/admin/realms/${REALM}/users`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      username: email,
      email,
      firstName: nome,
      lastName: sobrenome,
      enabled: true,
      emailVerified: true,
      credentials: [{ type: 'password', value: senha, temporary: false }],
    },
  });
  if (resposta.status() !== 201) throw new Error(`Criação do usuário: HTTP ${resposta.status()}`);
}
