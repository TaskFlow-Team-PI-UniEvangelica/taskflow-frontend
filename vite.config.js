import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      onwarn(warning, warn) {
        if (warning.message.includes('Module level directives cause errors when bundled, "use client"')) {
          return;
        }
        warn(warning);
      }
    }
  },
  // Testes (Vitest + Testing Library em jsdom). As variáveis VITE_* são fictícias: nenhum teste chama serviços reais.
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    include: ['src/**/*.test.{js,jsx}'],
    env: {
      VITE_API_URL: 'http://api.teste.local',
      VITE_KEYCLOAK_AUTHORITY: 'http://auth.teste.local/realms/taskflow-realm',
      VITE_KEYCLOAK_CLIENT_ID: 'taskflow-frontend',
      VITE_REDIRECT_URI: 'http://localhost:5173',
    },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/**/*.test.{js,jsx}', 'src/test/**', 'src/main.jsx'],
      reporter: ['text-summary', 'html', 'json-summary'],
      // Mínimo de linhas (medido em dez/2026: 16,7%, arredondado para baixo). As páginas são cobertas pelo E2E.
      thresholds: { lines: 15 },
    },
  },
})
