<div align="center">

<img src="public/clicko-ai-studios-logo-stacked.png" alt="Clicko AI Studios" width="420" />

### Estúdios de imagem, vídeo e publicidade com IA, governança comercial e execução local

<!-- version-badge:start -->
[![Versão](https://img.shields.io/badge/vers%C3%A3o-0.0.0-FF5C5C?style=for-the-badge)](CHANGELOG.md)
<!-- version-badge:end -->

![Node](https://img.shields.io/badge/Node-22-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?style=flat-square&logo=express&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.129-009688?style=flat-square&logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-pgvector-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-Celery-DC382D?style=flat-square&logo=redis&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-pronto-2496ED?style=flat-square&logo=docker&logoColor=white)
![FFmpeg](https://img.shields.io/badge/FFmpeg-m%C3%ADdia-007808?style=flat-square&logo=ffmpeg&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-E2E-2EAD33?style=flat-square&logo=playwright&logoColor=white)
![Licença](https://img.shields.io/badge/reposit%C3%B3rio-privado-lightgrey?style=flat-square)

</div>

---

## Sumário

- [Visão geral](#visão-geral)
- [Stack e ferramentas](#stack-e-ferramentas)
- [Arquitetura](#arquitetura)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Começando](#começando)
- [Scripts](#scripts)
- [Verificação](#verificação)
- [Versionamento](#versionamento)
- [Devlog](#devlog)
- [Documentação](#documentação)

## Visão geral

A **Clicko AI Studios** reúne estúdios de **imagem**, **vídeo** e **publicidade** em uma única aplicação. A KLIC, assistente global da Clicko, conversa com o usuário e aciona os fluxos de criação, edição e montagem.

- **Identidade e permissões** pertencem à sessão Clicko. O navegador nunca recebe chaves de provedores.
- **Execução local sem custo.** O perfil DEV roda tudo em loopback, com timeline FFmpeg e motion 2D reais, sem chamadas pagas.
- **Governança financeira.** Chamadas externas pagas exigem reserva prévia, orçamento positivo e recibo comercial assinado. Sem isso, a operação falha fechada.
- **Revisão humana.** Resultados de IA são candidatos; nada é aplicado ou renderizado automaticamente.

## Stack e ferramentas

| Camada | Tecnologias |
| --- | --- |
| **Frontend** | React 19, TypeScript 5.8, Vite 6, Tailwind CSS 4, lucide-react, react-markdown + remark-gfm |
| **BFF (Node)** | Express 4, `tsx`, `esbuild`, `openapi-fetch`, `pg`, `sharp`, `exceljs`, `mammoth`, `pdf-parse`, `fflate` |
| **Serviço de mídia e jobs** | Python 3.12, FastAPI, Uvicorn, SQLAlchemy 2, Alembic, Pydantic Settings, Celery, httpx, Pillow, boto3 |
| **Dados** | PostgreSQL com pgvector, Redis (filas Celery), SQLite no perfil DEV, armazenamento compatível com S3 |
| **IA e voz** | Google Gemini (`@google/genai`), Google Cloud Text-to-Speech, conexões LLM configuráveis (Chat Completions) |
| **Mídia** | FFmpeg/FFprobe (H.264/AAC), MoneyPrinterTurbo, motores Craft nativos (PhotoCraft, FilmCraft, EffectCraft) |
| **Autenticação** | JWT (PyJWT), bcrypt, ponte assinada Express → FastAPI |
| **Testes e qualidade** | Node test runner, Playwright, axe-core (acessibilidade), pytest, Ruff, `tsc --noEmit` |
| **Infra e CI** | Docker (multi-stage, Node 22 Alpine), GitHub Actions |
| **Conhecimento** | Cofre Obsidian *Clicko — Desenvolvimento* versionado em `Clicko - Desenvolvimento/` |

## Arquitetura

```text
Navegador (React/Vite)
        │  sessão Clicko, sem chaves de provedores
        ▼
Express (BFF)  ── RBAC, escopo de cliente, admissão comercial, streaming
        │  ponte JWT assinada
        ▼
FastAPI  ── projetos, mídia, jobs, ledger financeiro USD
        │
        ├── PostgreSQL / pgvector      ├── Redis + Celery (workers)
        └── FFmpeg · Craft · provedores de IA (somente com admissão)
```

Detalhes em [docs/evolution/2026-10-29-documentacao-sistema.md](docs/evolution/2026-10-29-documentacao-sistema.md) e nas [ADRs](docs/adr).

## Estrutura do repositório

| Pasta | Conteúdo |
| --- | --- |
| `src/` | Aplicação React: Studios, KLIC, Motion, automações, segurança |
| `server/` e `server.ts` | BFF Express, proxy dos Studios, integrações |
| `backend/` | FastAPI, serviços, migrações Alembic e testes Python |
| `workers/` | Workers isolados (Craft, identidade de imagem, mídia) |
| `scripts/` | Supervisor DEV, auditorias, build e [devlog automático](scripts/devlog.mjs) |
| `tests/` | Testes Node e Playwright |
| `docs/` | Arquitetura, operação, auditorias, ADRs e relatórios |
| `Clicko - Desenvolvimento/` | Cofre de produto e engenharia: mapa, roadmap e devlog narrativo |
| `public/` | Logo, favicon e assets de marca ([regras de marca](CLICKO-BRAND.md)) |

## Começando

**Pré-requisitos:** Node 22, Python 3.12 e FFmpeg (ou `FFMPEG_PATH`). PostgreSQL e Redis só são exigidos em produção.

```powershell
npm ci
Copy-Item .env.example .env   # preencha apenas o necessário; nunca versione o .env

# Perfil DEV local: loopback, sem login comercial, sem gastos
npm run dev:local
npm run dev:status            # em outro terminal
npm run dev:stop
```

Depois de subir, abra o [Dashboard](http://127.0.0.1:3018/dashboard) ou os [Studios](http://127.0.0.1:3018/studios). O modo DEV não é um bypass global e rejeita produção, proxies e origens remotas. Guia completo em [Modo desenvolvedor local](CLICKO_MODO_DESENVOLVEDOR_2026-10-23.md).

Produção exige PostgreSQL, migrações aplicadas pelo operador, Redis, workers Celery e armazenamento configurado. `ENVIRONMENT=production` valida essas restrições. Veja `npm run validate:production` e [docs/deployment](docs/deployment).

## Scripts

| Comando | Função |
| --- | --- |
| `npm run dev:local` | Supervisor DEV (frontend, BFF e FastAPI) |
| `npm run dev:status` / `dev:stop` | Consulta e para o perfil DEV |
| `npm run dev:reset` | Arquiva o perfil DEV (recuperável, exige confirmação) |
| `npm run build` | Build do Vite e bundles do servidor com esbuild |
| `npm start` | Servidor de produção a partir de `dist/` |
| `npm run lint` | Verificação de tipos (`tsc --noEmit`) |
| `npm test` | Testes Node de auditoria e arquivos privados |
| `npm run validate:production` | Valida o ambiente de produção |

## Verificação

```powershell
npm test
npm run lint
npm run build
$env:PYTHONPATH='backend'
.venv\Scripts\python.exe -m pytest backend/tests
```

Os testes Python usam banco e armazenamento temporários. Testes com *doubles* validam protocolo, não a qualidade de geração dos provedores. A situação atual das suítes e os limites conhecidos estão no [histórico](docs/historico/README-anterior.md#situação-atual--revisão-de-conclusão-de-22102026) e no [CHANGELOG](CHANGELOG.md).

## Versionamento

O projeto segue [SemVer](https://semver.org/lang/pt-BR/) e [Conventional Commits](https://www.conventionalcommits.org/pt-br/). A versão é calculada **automaticamente** a cada push na `main` pelo workflow [Devlog e versão](.github/workflows/devlog.yml):

| Tipo do commit | Efeito na versão |
| --- | --- |
| `feat:` | sobe a **minor** (`0.1.0` → `0.2.0`) |
| `fix:` · `perf:` · `refactor:` · sem prefixo | sobe a **patch** (`0.1.0` → `0.1.1`) |
| `feat!:` ou rodapé `BREAKING CHANGE:` | sobe a **major** (a **minor** enquanto a versão for `0.x`) |
| `docs:` · `test:` · `ci:` · `chore:` · `style:` · `build:` | não altera a versão |

O workflow atualiza `package.json`, `package-lock.json`, este README e o [CHANGELOG](CHANGELOG.md), commita como `chore(release): vX.Y.Z [skip ci]` e cria a tag `vX.Y.Z`. Exemplos de mensagem:

```text
feat(video): adiciona exportação de briefing para o Claude
fix(studios): corrige recuperação do projeto após reinício
feat(api)!: remove rota legada de edição de imagem
```

## Devlog

Cada commit novo na `main` vira um dropdown com **autor**, versão, tipo, link do commit e arquivos alterados. Os 15 mais recentes aparecem abaixo; o histórico completo por versão está no [CHANGELOG](CHANGELOG.md) e em `docs/devlog.json`. Não edite este bloco à mão: ele é regenerado pelo workflow.

<!-- devlog:start -->
_O primeiro registro aparece aqui depois do próximo push na `main`._
<!-- devlog:end -->

> O devlog narrativo, com contexto e evidências por entrega, fica no cofre em [Clicko - Desenvolvimento/03 Histórico/Devlog.md](Clicko%20-%20Desenvolvimento/03%20Hist%C3%B3rico/Devlog.md).

## Documentação

- [Documentação central do sistema](docs/evolution/2026-10-29-documentacao-sistema.md) — áreas, arquitetura, fluxos, operação e pendências
- [Cofre Clicko — Desenvolvimento](Clicko%20-%20Desenvolvimento/00%20In%C3%ADcio.md) — mapa do produto, roadmap e devlog (abra como cofre no Obsidian)
- [README histórico](docs/historico/README-anterior.md) — Motion Gemini experimental, revisão dos Studios, auditorias, Craft, governança financeira e relatórios de etapas anteriores
- [Regras de marca](CLICKO-BRAND.md) · [Autenticação](docs/AUTHENTICATION.md) · [Governança e persistência](docs/GOVERNANCE-PERSISTENCE.md)
