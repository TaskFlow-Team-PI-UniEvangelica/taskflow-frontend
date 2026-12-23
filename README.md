## Taskflow - Frontend
Aplicação web desenvolvida para ser a interface visual do sistema Taskflow, permitindo o gerenciamento interativo de organizações, usuários, equipes e tarefas (via Kanban). Construída com **React 19** e **Vite 7** sobre **Node 26 LTS**, a aplicação é totalmente containerizada com **Docker**, garantindo alta estabilidade e separação clara entre os ambientes de desenvolvimento e produção (utilizando **Nginx Unprivileged 1.31-alpine**).
Este repositório atua em conjunto com a Taskflow API e faz parte da execução do Projeto Integrativo e do Projeto de Conclusão de Curso da Universidade Evangélica de Goiás (UniEVANGÉLICA).

> **Situação dos ambientes (dezembro de 2026):** não há instância pública do TaskFlow em operação; os domínios citados nas seções de produção não estão publicados. A forma oficial de executar e avaliar o sistema é o **ambiente de desenvolvimento local** (`make run-dev`, em [Ambiente de desenvolvimento](#ambiente-de-desenvolvimento)), junto com a API conforme o roteiro *Execução local para avaliação* do [README do backend](https://github.com/TaskFlow-Team-PI-UniEvangelica/taskflow-backend-api#execução-local-para-avaliação). Roteiro validado em 23/12/2026 a partir de um clone limpo.

## Configuração e Variáveis de Ambiente
Antes de iniciar o frontend, faça uma cópia do arquivo `.env.example` renomeando-o para `.env` e preencha a URL da API do backend e as configurações de autenticação do Keycloak (Autoridade, Client ID, Redirect URI).

## Dependências e Tecnologias Usadas

* **Runtime / Engine:** Node.js **26 LTS** (`engines.node >= 26`)
* **Linguagem:** JavaScript (JSX)
* **Biblioteca Principal:** React 19
* **Build e Empacotador:** Vite 7
* **Roteamento:** React Router DOM 7
* **Autenticação OIDC:** `react-oidc-context` + `oidc-client-ts` (PKCE, Keycloak **26**)
* **Infraestrutura e Deploy:** Docker, Docker Compose, Nginx Unprivileged **1.31-alpine** (porta `8080`, CSP efetiva) e GitHub Actions + Trivy
* **Qualidade Estática:** ESLint (`eslint.config.js`)
* **Automação de Comandos:** GNU Make (`Makefile`)
* **Gerenciador de Pacotes:** NPM

## Estrutura de pastas

```
taskflow-frontend/
├── .github/workflows/ci-cd.yml       # Pipeline (lint + build + imagem ARM64 + Trivy + deploy manual)
├── nginx/
│   └── default.conf.template         # Configuração Nginx 1.31 com CSP efetiva e cache SPA
├── public/                           # Arquivos estáticos e globais (favicon, imagens)
├── src/                              # Código-fonte principal da aplicação React
│   ├── auth/                         # Cliente OIDC / Keycloak (sessionStorage, PKCE, clearTabSession)
│   ├── components/                   # Componentes visuais e de layout reutilizáveis
│   │   ├── DashboardLayout/          # Layout base (sidebar rolável, avatar 512x512 JPEG, convites)
│   │   ├── ErrorBoundary/            # Fallback de erro em dois níveis (global e por rota)
│   │   ├── SessionErrorModal/        # Modal acionável quando ocorre erro de autenticação (auth.error)
│   │   └── TaskHistory/              # Timeline de auditoria (TaskTimeline) e modal de tarefas excluídas
│   ├── context/                      # Contextos globais (ThemeContext, OrganizationContext com hot reload 4s)
│   ├── pages/                        # Telas roteáveis completas da aplicação
│   │   ├── Dashboard/                # Visão geral e métricas da organização ativa
│   │   ├── Kanban/                   # Quadro Kanban interativo com drag-and-drop e identificação por ID
│   │   ├── Landing/                  # Landing page pública com CTAs de login/cadastro
│   │   ├── Organizations/            # Gestão de organizações e 4 seções de governança RBAC
│   │   ├── Tasks/                    # Criação e edição de tarefas (EditTasks)
│   │   └── Teams/                    # Gestão de equipe, convites por e-mail e hierarquia de papéis
│   ├── App.jsx                       # Roteamento protegido, renovação de sessão e tratamento de callbacks OIDC
│   ├── index.css                     # Estilos globais e variáveis de tema Light/Dark
│   └── main.jsx                      # Ponto de entrada com AuthProvider e ErrorBoundary global
├── .dockerignore                     # Exclusões para build limpo da imagem
├── .env.example                      # Modelo de variáveis de ambiente para dev e prod
├── .trivyignore                      # Exceções justificadas para scan Trivy
├── docker-compose.yml                # Orquestração de Produção (Nginx na porta 80 -> 8080)
├── docker-compose-dev.yml            # Orquestração de Desenvolvimento (Vite com Hot Reload)
├── Dockerfile                        # Multi-stage (Node 26 -> Nginx Unprivileged 1.31-alpine)
├── Dockerfile-dev                    # Imagem de Desenvolvimento (Node 26 + Vite)
├── eslint.config.js                  # Regras de lint do projeto
├── Makefile                          # Atalhos Docker
├── package.json                      # Dependências e scripts NPM
└── vite.config.js                    # Configurações do Vite
```


## Segurança, Autenticação e Resiliência
O TaskFlow Frontend utiliza **OIDC (OpenID Connect)** integrado ao **Keycloak 26**, adotando as seguintes diretrizes:
- **Fluxo Authorization Code com PKCE:** Implementado via `react-oidc-context` e `oidc-client-ts`, garantindo troca criptográfica de tokens no navegador sem exposição de *client secrets*.
- **Tokens no `sessionStorage` e Renovação Silenciosa:** A sessão da aba fica isolada no `sessionStorage` (`clearTabSession()` remove apenas os tokens da aba ao invalidar, preservando o `state` de logins em andamento em outras abas; tokens legados no `localStorage` são limpos na inicialização). Novas abas autenticam via SSO sem pedir senha, e acessos com access token vencido tentam renovação silenciosa via refresh token antes de encerrar a sessão.
- **Fluxo de Cadastro com Confirmação Manual de Login:** Ao concluir cadastro ou verificação de e-mail (`verified=1`), a sessão temporária é encerrada e o usuário é direcionado ao login explícito (`prompt: 'login'`), evitando auto-login indevido.
- **Content Security Policy (CSP) Efetiva e Headers Nginx:** O servidor Nginx Unprivileged (`1.31-alpine`, UID `101`, porta `8080`) envia cabeçalho efetivo `Content-Security-Policy` (`script-src 'self'`, origens de API/Keycloak injetadas em build, `frame-ancestors 'none'`, `form-action 'self'`, `base-uri 'self'`, `object-src 'none'`), além de `X-Frame-Options: DENY` e `X-Content-Type-Options: nosniff`.
- **Resiliência de Interface (`ErrorBoundary` + `SessionErrorModal`):** `ErrorBoundary` em dois níveis (raiz e `<Outlet />`, resetando automaticamente ao mudar de rota) evita tela branca em falhas inesperadas de renderização, e `SessionErrorModal` oferece recuperação acionável quando há `auth.error`.
- **Upload de Avatar Otimizado:** O recorte no cliente redimensiona a imagem para no máximo **512×512 JPEG** (qualidade `0.9` com fundo branco para PNGs transparentes), mantendo conformidade com o limite de 2 MB da API.
- **Rotas Protegidas:** Usuários sem token ativo que acessam rotas internas (`/dashboard`, `/kanban`, `/tasks`, `/edit-tasks`, `/teams`, `/organizations`) são redirecionados para `/`.

## Pipeline de CI/CD
O workflow `.github/workflows/ci-cd.yml` faz lint e build em toda PR e push. O **deploy é manual**: a produção está prevista, mas não implantada, e um merge na `main` não deve publicar sem uma decisão explícita.

| Evento | Lint e build | Imagens ARM64 + Trivy | Deploy na Oracle Cloud |
|---|---|---|---|
| PR para `homol`/`main` e push na `homol` | roda | — | — |
| Push na `main` (merge) | roda | roda (a tag `latest` só é promovida se o Trivy não encontrar CRITICAL) | — |
| Disparo manual na `main` (*Actions* → workflow → *Run workflow*) | roda | roda | **roda**, só se as imagens passarem no Trivy |

## Requisitos para rodar
- Docker e Docker Compose V2
- Make (para executar os atalhos no Linux)
- NodeJS **26 LTS** (caso queira executar manualmente fora do Docker)

## Configuração do `.env` (Desenvolvimento e Produção)
Crie um arquivo chamado `.env` na raiz do projeto. Ele será lido pelo Vite em Desenvolvimento e passado como `build-arg` pelo Docker em Produção.

### Para Desenvolvimento Local (`make run-dev`)
Use as URLs locais. O Vite usará a porta `5173`.
```env
# URL da sua API Java (Local)
VITE_API_URL=http://localhost:8080

# Configurações do Keycloak (Local)
VITE_KEYCLOAK_AUTHORITY=http://localhost:9090/realms/taskflow-realm
VITE_KEYCLOAK_CLIENT_ID=taskflow-frontend
VITE_REDIRECT_URI=http://localhost:5173
```

### Para Produção (`make run`)
> Configuração **prevista, não implantada**: os domínios abaixo não estão publicados.

Em produção, seriam utilizados os domínios oficiais protegidos pelo Cloudflare Tunnel.
```env
# URL da sua API Pública (Com HTTPS)
VITE_API_URL=https://api.taskflow.party

# Configurações do Keycloak (Público via Cloudflare)
VITE_KEYCLOAK_AUTHORITY=https://auth.taskflow.party/realms/taskflow-realm
VITE_KEYCLOAK_CLIENT_ID=taskflow-frontend

# URL de redirecionamento (URL oficial do Front-end)
VITE_REDIRECT_URI=https://taskflow.party
```

## Passos para rodar via Linux (Docker + Makefile)

1. **Clone o repositório:**
Clone o repositório do frontend usando terminal ou baixando o arquivo ZIP.

2. **Acesse a pasta do projeto pelo terminal:**
   ```bash
   cd taskflow-frontend
   ```

3. **Tenha seu `.env` configurado:**
Siga as instruções do tópico anterior para criar o `.env` da aplicação.

4. **Rode o Backend Spring Boot:**
Instruções de execução do backend estão no README do repositório da API.

5. **Escolha o ambiente que deseja subir:**
- Garanta que o Docker tenha permissão de execução no seu sistema.
- Os containers publicam as portas só em `127.0.0.1`, então o frontend fica acessível apenas nesta máquina. Para abrir em outro aparelho da rede, troque temporariamente `127.0.0.1:` por `0.0.0.0:` no compose usado, sem commitar a mudança.

### Ambiente de desenvolvimento
- Rodar em ambiente de desenvolvimento usando Vite:
   ```
   make run-dev
   ```
   Acesse no navegador: `http://localhost:5173`
- Para desligar os containers:
   ```
   make down
   ```
- Derruba o container de desenvolvimento e apaga as imagens:
   ```
   make clean-dev
   ```
- Acessar os logs do container de desenvolvimento:
   ```
   make logs-dev
   ```
- Acessar container de desenvolvimento para executar comandos Linux:
   ```
   make terminal-dev
   ```
   Para sair digite `exit` no terminal.

### Ambiente de produção (build local)
> Este modo serve para validar a imagem Nginx localmente, em `http://localhost`. Para o login funcionar nele:
> - no `.env`, use `VITE_REDIRECT_URI=http://localhost` (as demais variáveis são as do ambiente de desenvolvimento);
> - o client `taskflow-frontend` do Keycloak local precisa aceitar `http://localhost`. Um realm importado a partir do `realm-export.json` atual já aceita. Se o seu Keycloak foi criado antes disso, aplique uma vez os ajustes da seção "Atualizar o client em um Keycloak já existente" do README da API.

- Rodar em ambiente de produção usando Nginx (mapeado para a porta `80` da máquina, em `127.0.0.1`):
   ```
   make run
   ```
   Acesse no navegador: `http://localhost/`
- Para desligar container de produção:
   ```
   make down
   ```
- Derruba o container de produção e apaga as imagens:
   ```
   make clean
   ```
- Acessar os logs do container de produção:
   ```
   make logs
   ```
- Acessar container de produção para executar comandos Linux (a imagem Alpine usa `sh`):
   ```
   make terminal
   ```
   Para sair digite `exit` no terminal.

6. **Como acessar o Dashboard:** Faça o login com um usuário válido; caso não tenha conta, registre um novo usuário e confirme o e-mail.


## Passos para rodar via Windows (Docker)

1. **Clone o repositório:**
Clone o repositório do frontend usando terminal ou baixando o arquivo ZIP.

2. **Acesse a pasta do projeto pelo terminal:**
   ```bash
   cd taskflow-frontend
   ```

3. **Tenha seu `.env` configurado:**
Siga as instruções do tópico anterior para criar o `.env` da aplicação.

4. **Rode o Backend Spring Boot:**
Instruções de execução do backend estão no README do repositório da API.

5. **Escolha o ambiente que deseja subir:**

### Ambiente de desenvolvimento
- Rodar em ambiente de desenvolvimento usando Vite:
   ```
   docker compose -f docker-compose-dev.yml up --build
   ```
   Acesse no navegador: `http://localhost:5173`
- Para desligar container de desenvolvimento:
   ```
   docker compose -f docker-compose-dev.yml down
   ```
- Derruba o container de desenvolvimento e apaga as imagens:
   ```
   docker compose -f docker-compose-dev.yml down --rmi all
   ```
- Acessar os logs do container de desenvolvimento:
   ```
   docker compose -f docker-compose-dev.yml logs -f
   ```
- Acessar container de desenvolvimento:
   ```
   docker exec -it taskflow_frontend_dev bash
   ```
   Para sair digite `exit` no terminal.

### Ambiente de produção
- Rodar em ambiente de produção usando Nginx:
   ```
   docker compose up --build
   ```
   Acesse no navegador: `http://localhost/`
- Para desligar container de produção:
   ```
   docker compose down
   ```
- Derruba o container de produção e apaga as imagens:
   ```
   docker compose down --rmi all
   ```
- Acessar os logs do container de produção:
   ```
   docker compose logs -f
   ```
- Acessar container de produção (imagem Alpine possui `sh`, não `bash`):
   ```
   docker exec -it taskflow_frontend sh
   ```
   Para sair digite `exit` no terminal.

6. **Como acessar o Dashboard:** Faça o login com um usuário válido; caso não tenha conta, registre um novo usuário e confirme o e-mail.

## Passos para rodar manualmente (Node 26 LTS)
- Necessário ter o **Node.js 26 LTS** instalado no computador.
- Clonar o projeto e entrar no terminal na raiz do projeto.
- Rode o Backend Spring Boot (instruções no README do repositório da API).
- Instale as dependências com:
  ```bash
  npm ci
  ```
- Valide lint e build de produção com:
  ```bash
  npm run lint
  npm run build
  ```
- Rode o servidor local com:
  ```bash
  npm run dev
  ```
- Acesse a URL local pelo Vite: `http://localhost:5173/`

## Testes E2E (Playwright)
As jornadas de ponta a ponta ficam em `e2e/` e percorrem o sistema inteiro: navegador, frontend, Keycloak, API e banco. Os e-mails de confirmação são lidos do Mailpit.
1. **Cadastro e acesso:** criação de conta pelo Keycloak, confirmação pelo e-mail, definição de senha e entrada no Dashboard.
2. **Ciclo da tarefa:** organização, tarefa, arrastar no Kanban (o status persiste) e exclusão com confirmação.
3. **Isolamento entre empresas:** um usuário de outra organização recebe `403` da API ao tentar ler ou excluir tarefas que não são da organização dele.
4. **Acessibilidade:** o [axe-core](https://github.com/dequelabs/axe-core) audita 12 telas (landing, cadastro e login do Keycloak, Dashboard, Kanban, histórico, Criar e Editar Tarefas, Organizações, Equipe, convite e perfil) pelos critérios WCAG 2.1 níveis A e AA. A meta é nenhuma violação crítica ou séria; a jornada reprova se houver alguma.

Para rodar localmente:
1. Suba o backend com `make run-dev` (README da API) e o frontend com `make run-dev` ou `npm run dev`, na porta `5173`.
2. Instale o navegador do Playwright uma vez:
   ```bash
   npx playwright install chromium
   ```
3. Execute as jornadas (ou `npm run test:e2e:ui` para o modo visual):
   ```bash
   npm run test:e2e
   ```
   Para rodar só a auditoria de acessibilidade: `npm run test:a11y`. O resultado fica em `relatorio-acessibilidade/` (`resumo.md` com a tabela por tela e `resultado.json` com cada violação).
Cada execução cria usuários e organizações com e-mails únicos `@taskflow.test` no ambiente local. Nas jornadas 2 e 3, os usuários são criados já verificados pela API de administração do Keycloak de desenvolvimento, com as credenciais do `.env.example` do backend. As URLs podem ser trocadas por `E2E_BASE_URL`, `E2E_API_URL`, `E2E_KEYCLOAK_URL` e `E2E_MAILPIT_URL`.

No GitHub Actions, o workflow **Testes E2E** (`.github/workflows/e2e.yml`) roda em toda PR para a `homol` e também pode ser disparado manualmente. Ele sobe o mesmo ambiente a partir do `docker-compose.dev.yml` do backend. O resumo de acessibilidade aparece na página da execução e fica disponível por 90 dias como o artefato `relatorio-acessibilidade`. Quando falha, publica o relatório do Playwright (trace, capturas e vídeo) e os logs dos containers.
