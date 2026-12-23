import { defineConfig, devices } from '@playwright/test';

// Testes de ponta a ponta: navegador → frontend → Keycloak → API → PostgreSQL, com e-mails capturados pelo Mailpit.
// Exigem o ambiente local no ar (README: "Testes E2E"). As URLs podem ser trocadas por variáveis de ambiente.
export default defineConfig({
  testDir: './e2e',
  // As jornadas compartilham o mesmo Keycloak e banco: execução em série deixa os resultados previsíveis
  workers: 1,
  fullyParallel: false,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    locale: 'pt-BR',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
