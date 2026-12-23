import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  JUST_SIGNED_IN_KEY,
  POST_REGISTER_LOGIN_KEY,
  REGISTERED_EMAIL_KEY,
  REGISTER_FLOW_KEY,
  clearOidcStorage,
  clearTabSession,
  hasActiveStoredToken,
  keycloakConfig,
  oidcSettings,
  removeLegacyLocalTokens,
} from './keycloakConfig';

const CHAVE_SESSAO = `oidc.user:${oidcSettings.authority}:${oidcSettings.client_id}`;
const agoraEmSegundos = () => Math.floor(Date.now() / 1000);

describe('armazenamento dos tokens', () => {
  it('guarda a sessão OIDC no sessionStorage, nunca no localStorage', async () => {
    await oidcSettings.userStore.set('user:teste', '{"access_token":"x"}');
    expect(window.sessionStorage.getItem('oidc.user:teste')).toBe('{"access_token":"x"}');
    expect(window.localStorage.getItem('oidc.user:teste')).toBeNull();
  });

  it('usa authorization code (com PKCE pelo oidc-client-ts) e as variáveis do ambiente', () => {
    expect(oidcSettings.response_type).toBe('code');
    expect(oidcSettings.client_id).toBe('taskflow-frontend');
    expect(keycloakConfig.monitorSession).toBe(false);
  });
});

describe('limpeza de storage', () => {
  beforeEach(() => {
    window.localStorage.setItem('oidc.user:antigo', 'token-legado');
    window.localStorage.setItem('oidc.state-em-andamento', 'state');
    window.localStorage.setItem('taskflow:tema', 'escuro');
    window.sessionStorage.setItem('oidc.user:aba', 'token-da-aba');
    window.sessionStorage.setItem('taskflow:outra', 'valor');
  });

  it('removeLegacyLocalTokens apaga só tokens antigos do localStorage', () => {
    removeLegacyLocalTokens();
    expect(window.localStorage.getItem('oidc.user:antigo')).toBeNull();
    expect(window.localStorage.getItem('oidc.state-em-andamento')).toBe('state');
    expect(window.localStorage.getItem('taskflow:tema')).toBe('escuro');
    expect(window.sessionStorage.getItem('oidc.user:aba')).toBe('token-da-aba');
  });

  it('clearTabSession apaga só a sessão desta aba e preserva logins em andamento', () => {
    clearTabSession();
    expect(window.sessionStorage.getItem('oidc.user:aba')).toBeNull();
    expect(window.sessionStorage.getItem('taskflow:outra')).toBe('valor');
    expect(window.localStorage.getItem('oidc.state-em-andamento')).toBe('state');
  });

  it('clearOidcStorage apaga tudo que é OIDC nos dois storages e preserva o resto', () => {
    clearOidcStorage();
    expect(window.localStorage.getItem('oidc.user:antigo')).toBeNull();
    expect(window.localStorage.getItem('oidc.state-em-andamento')).toBeNull();
    expect(window.sessionStorage.getItem('oidc.user:aba')).toBeNull();
    expect(window.localStorage.getItem('taskflow:tema')).toBe('escuro');
    expect(window.sessionStorage.getItem('taskflow:outra')).toBe('valor');
  });
});

describe('hasActiveStoredToken', () => {
  const salvar = (valor) => window.sessionStorage.setItem(CHAVE_SESSAO, valor);

  it('é falso sem sessão salva', () => {
    expect(hasActiveStoredToken()).toBe(false);
  });

  it('é falso quando a sessão não tem access_token', () => {
    salvar(JSON.stringify({ id_token: 'x' }));
    expect(hasActiveStoredToken()).toBe(false);
  });

  it('é falso quando o token expirou', () => {
    salvar(JSON.stringify({ access_token: 'x', expires_at: agoraEmSegundos() - 10 }));
    expect(hasActiveStoredToken()).toBe(false);
  });

  it('é verdadeiro com token válido', () => {
    salvar(JSON.stringify({ access_token: 'x', expires_at: agoraEmSegundos() + 300 }));
    expect(hasActiveStoredToken()).toBe(true);
  });

  it('é falso com JSON corrompido, sem lançar erro', () => {
    salvar('{corrompido');
    expect(hasActiveStoredToken()).toBe(false);
  });

  it('ignora token guardado no localStorage (versões antigas)', () => {
    window.localStorage.setItem(CHAVE_SESSAO, JSON.stringify({ access_token: 'x' }));
    expect(hasActiveStoredToken()).toBe(false);
  });
});

describe('retorno do Keycloak (onSigninCallback)', () => {
  let replace;

  beforeEach(() => {
    replace = vi.fn();
    vi.stubGlobal('location', { ...window.location, pathname: '/', replace });
    vi.spyOn(window.history, 'replaceState').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('login normal: limpa ?code= da URL, marca a entrada e vai para o Dashboard', async () => {
    await keycloakConfig.onSigninCallback({ profile: { email: 'ana@teste.local' } });
    expect(window.history.replaceState).toHaveBeenCalled();
    expect(window.sessionStorage.getItem(JUST_SIGNED_IN_KEY)).toBe('1');
    expect(replace).toHaveBeenCalledWith('/dashboard');
  });

  it('depois do cadastro não entra automaticamente: limpa os tokens e encerra a sessão no Keycloak', async () => {
    window.localStorage.setItem(REGISTER_FLOW_KEY, '1');
    window.sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify({ access_token: 'x' }));

    await keycloakConfig.onSigninCallback({ id_token: 'id-token-teste', profile: { email: 'ana@teste.local' } });

    expect(window.localStorage.getItem(REGISTER_FLOW_KEY)).toBeNull();
    expect(window.sessionStorage.getItem(POST_REGISTER_LOGIN_KEY)).toBe('1');
    expect(window.sessionStorage.getItem(REGISTERED_EMAIL_KEY)).toBe('ana@teste.local');
    expect(window.sessionStorage.getItem(CHAVE_SESSAO)).toBeNull();
    expect(window.sessionStorage.getItem(JUST_SIGNED_IN_KEY)).toBeNull();

    const destino = new URL(replace.mock.calls[0][0]);
    expect(destino.origin + destino.pathname).toBe(`${oidcSettings.authority}/protocol/openid-connect/logout`);
    expect(destino.searchParams.get('id_token_hint')).toBe('id-token-teste');
    expect(destino.searchParams.get('post_logout_redirect_uri')).toBe(oidcSettings.redirect_uri);
  });

  it('cadastro sem id_token volta para a landing page', async () => {
    await keycloakConfig.onSigninCallback({ url_state: 'register', profile: {} });
    expect(window.sessionStorage.getItem(POST_REGISTER_LOGIN_KEY)).toBe('1');
    expect(replace).toHaveBeenCalledWith('/');
  });
});
