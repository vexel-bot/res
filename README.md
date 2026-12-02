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

## 🆕 Novidades (Devlog)

Cada commit novo na `main` vira um dropdown com **autor**, versão, tipo, link do commit e arquivos alterados. Clique para abrir. Os 15 mais recentes ficam aqui; o histórico completo por versão está no [CHANGELOG](CHANGELOG.md). Este bloco é regenerado pelo workflow, não edite à mão.

<!-- devlog:start -->
_O primeiro registro aparece aqui depois do próximo push na `main`._
<!-- devlog:end -->

> Contexto e evidências por entrega ficam no [devlog narrativo](Clicko%20-%20Desenvolvimento/03%20Hist%C3%B3rico/Devlog.md) do cofre.

---

## Visão geral

A **Clicko AI Studios** reúne estúdios de **imagem**, **vídeo** e **publicidade** em uma única aplicação. A KLIC, assistente global da Clicko, conversa com o usuário e aciona os fluxos de criação, edição e montagem.

- **Identidade e permissões** pertencem à sessão Clicko. O navegador nunca recebe chaves de provedores.
- **Execução local sem custo.** O perfil DEV roda tudo em loopback, com timeline FFmpeg e motion 2D reais, sem chamadas pagas.
- **Governança financeira.** Chamadas externas pagas exigem reserva prévia, orçamento positivo e recibo comercial assinado. Sem isso, a operação falha fechada.
- **Revisão humana.** Resultados de IA são candidatos; nada é aplicado ou renderizado automaticamente.

## 🧰 Stack e ferramentas

### Frontend
<img src="https://skillicons.dev/icons?i=react,ts,vite,tailwind&perline=8" alt="" height="48" />

React 19 · TypeScript 5.8 · Vite 6 · Tailwind CSS 4 · lucide-react · react-markdown + remark-gfm

### BFF (Node)
<img src="https://skillicons.dev/icons?i=nodejs,express&perline=8" alt="" height="48" />

Express 4 · `tsx` · `esbuild` · `openapi-fetch` · `pg` · `sharp` · `exceljs` · `mammoth` · `pdf-parse` · `fflate`

### Serviço de mídia e jobs
<img src="https://skillicons.dev/icons?i=python,fastapi,redis&perline=8" alt="" height="48" /> <img src="https://img.shields.io/badge/SQLAlchemy-D71F00?style=flat-square&logo=sqlalchemy&logoColor=white" alt="SQLAlchemy" /> <img src="https://img.shields.io/badge/Celery-37814A?style=flat-square&logo=celery&logoColor=white" alt="Celery" />

Python 3.12 · FastAPI · Uvicorn · SQLAlchemy 2 · Alembic · Pydantic Settings · Celery · httpx · Pillow · boto3

### Dados
<img src="https://skillicons.dev/icons?i=postgres,redis,sqlite,aws&perline=8" alt="" height="48" />

PostgreSQL com pgvector · Redis (filas Celery) · SQLite no perfil DEV · armazenamento compatível com S3

### IA, voz e mídia
<img src="https://img.shields.io/badge/Google%20Gemini-8E75B2?style=flat-square&logo=googlegemini&logoColor=white" alt="Google Gemini" /> <img src="https://img.shields.io/badge/Cloud%20TTS-4285F4?style=flat-square&logo=googlecloud&logoColor=white" alt="Cloud TTS" /> <img src="https://img.shields.io/badge/FFmpeg-007808?style=flat-square&logo=ffmpeg&logoColor=white" alt="FFmpeg" />

Gemini (`@google/genai`) · Google Cloud Text-to-Speech · conexões LLM configuráveis · FFmpeg/FFprobe (H.264/AAC) · MoneyPrinterTurbo · motores Craft (PhotoCraft, FilmCraft, EffectCraft)

### Autenticação
<img src="https://img.shields.io/badge/JWT-000000?style=flat-square&logo=jsonwebtokens&logoColor=white" alt="JWT" /> <img src="https://img.shields.io/badge/bcrypt-003A70?style=flat-square&logo=letsencrypt&logoColor=white" alt="bcrypt" />

PyJWT · bcrypt · ponte assinada Express → FastAPI

### Testes e qualidade
<img src="https://img.shields.io/badge/Playwright-2EAD33?style=flat-square&logo=playwright&logoColor=white" alt="Playwright" /> <img src="https://img.shields.io/badge/pytest-0A9EDC?style=flat-square&logo=pytest&logoColor=white" alt="pytest" /> <img src="https://img.shields.io/badge/Ruff-D7FF64?style=flat-square&logo=ruff&logoColor=black" alt="Ruff" /> <img src="https://img.shields.io/badge/axe--core-663399?style=flat-square&logo=axe&logoColor=white" alt="axe-core" />

Node test runner · Playwright · axe-core (acessibilidade) · pytest · Ruff · `tsc --noEmit`

### Infra e documentação
<img src="https://skillicons.dev/icons?i=docker,githubactions,obsidian&perline=8" alt="" height="48" />

Docker (multi-stage, Node 22 Alpine) · GitHub Actions · cofre Obsidian *Clicko — Desenvolvimento*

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

## Documentação

- [Documentação central do sistema](docs/evolution/2026-10-29-documentacao-sistema.md) — áreas, arquitetura, fluxos, operação e pendências
- [Cofre Clicko — Desenvolvimento](Clicko%20-%20Desenvolvimento/00%20In%C3%ADcio.md) — mapa do produto, roadmap e devlog (abra como cofre no Obsidian)
- [README histórico](docs/historico/README-anterior.md) — Motion Gemini experimental, revisão dos Studios, auditorias, Craft, governança financeira e relatórios de etapas anteriores
- [Regras de marca](CLICKO-BRAND.md) · [Autenticação](docs/AUTHENTICATION.md) · [Governança e persistência](docs/GOVERNANCE-PERSISTENCE.md)
