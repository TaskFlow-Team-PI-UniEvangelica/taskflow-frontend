// Endereços do ambiente local (mesmos padrões do .env.example do backend e do frontend)
export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:8080';
export const KEYCLOAK_URL = process.env.E2E_KEYCLOAK_URL ?? 'http://localhost:9090';
export const MAILPIT_URL = process.env.E2E_MAILPIT_URL ?? 'http://localhost:8025';
export const REALM = 'taskflow-realm';

/** E-mail único por execução, para as jornadas poderem rodar várias vezes no mesmo ambiente. */
export function emailUnico(prefixo) {
  const sufixo = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefixo}-${sufixo}@taskflow.test`;
}

/** Senha aleatória que atende à política do realm (maiúscula, minúscula, dígito, 8+ caracteres). */
export function senhaAleatoria() {
  return `Tf${Math.random().toString(36).slice(2, 10)}${Date.now() % 1000}!A9`;
}
