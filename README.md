<div align="center">

<img src="public/clicko-ai-studios-logo-stacked.png" alt="Clicko AI Studios" width="420" />

### Estúdios de imagem, vídeo e publicidade com IA, governança comercial e execução local

<!-- version-badge:start -->
[![Versão](https://img.shields.io/badge/vers%C3%A3o-0.7.0-FF5C5C?style=for-the-badge)](CHANGELOG.md)
<!-- version-badge:end -->

![Node](https://img.shields.io/badge/Node-22-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?style=flat-square&logo=express&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.11-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.129-009688?style=flat-square&logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-pgvector-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-Celery-DC382D?style=flat-square&logo=redis&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-pronto-2496ED?style=flat-square&logo=docker&logoColor=white)
![FFmpeg](https://img.shields.io/badge/FFmpeg-m%C3%ADdia-007808?style=flat-square&logo=ffmpeg&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-E2E-2EAD33?style=flat-square&logo=playwright&logoColor=white)

</div>

---

## Novidades (Devlog)

Cada commit novo na `main` vira um dropdown com **autor**, versão, tipo, link do commit e arquivos alterados. Clique para abrir. Os 15 mais recentes ficam aqui; o histórico completo por versão está no [CHANGELOG](CHANGELOG.md). Este bloco é regenerado pelo workflow, não edite à mão.

<!-- devlog:start -->
<details>
<summary><b>v0.7.0</b> · 04/12/2026 · Funcionalidade(video): cartelas de marca e trilha sob a fala — <i>Codex (@codex)</i></summary>

- **Autor:** Codex (@codex)
- **Commit:** [`7315da085`](https://github.com/vexel-bot/res/commit/7315da0857cd6978cdf6d5fd881cfd7e32701f08)
- **Versão:** `0.7.0` (antes `0.6.1`)
- **Tipo:** Funcionalidade · escopo `video`

**Arquivos (28)**

- alterado: `.gitattributes`
- alterado: `.github/workflows/studios-video-assembly.yml`
- alterado: `"Clicko - Desenvolvimento/01 Produto/Est\303\272dio de V\303\255deo.md"`
- alterado: `Clicko - Desenvolvimento/02 Planejamento/Roadmap.md`
- alterado: `"Clicko - Desenvolvimento/03 Hist\303\263rico/Devlog.md"`
- alterado: `backend/app/domain/studios/video_direction.py`
- alterado: `backend/app/providers/studios/direction_media.py`
- alterado: `backend/app/providers/studios/direction_scene.py`
- adicionado: `backend/app/providers/studios/direction_templates.py`
- alterado: `backend/app/routers/studio_archive.py`
- alterado: `backend/app/routers/studio_direction.py`
- alterado: `backend/app/services/studios/video_direction.py`
- adicionado: `backend/tests/test_brand_card.py`
- adicionado: `backend/tests/test_music_ducking.py`
- adicionado: `docs/plans/2026-12-04-etapa-7-capacidades-audiovisuais.md`
- alterado: `docs/studios/MONEYPRINTERTURBO.md`
- adicionado: `scripts/validation/advanced_media.py`
- alterado: `scripts/verify-studios.mjs`
- alterado: `src/studios/video/VideoDirectionPanel.tsx`
- adicionado: `workers/direction-templates/.dockerignore`
- adicionado: `workers/direction-templates/.gitignore`
- adicionado: `workers/direction-templates/Dockerfile`
- adicionado: `workers/direction-templates/brand-card.ts`
- adicionado: `workers/direction-templates/package-lock.json`
- adicionado: `workers/direction-templates/package.json`
- adicionado: `workers/direction-templates/project.ts`
- adicionado: `workers/direction-templates/render.mjs`
- adicionado: `workers/direction-templates/render.sh`

</details>

<details>
<summary><b>v0.6.1</b> · 04/12/2026 · Testes(studios): usa perfil curto no navegador Linux — <i>Codex (@codex)</i></summary>

- **Autor:** Codex (@codex)
- **Commit:** [`f20699b5a`](https://github.com/vexel-bot/res/commit/f20699b5aa3eed3717cd49730c1df14bd61cd9ac)
- **Versão:** `0.6.1` (sem mudança de versão)
- **Tipo:** Testes · escopo `studios`

**Arquivos (2)**

- alterado: `playwright.video-assembly.config.ts`
- alterado: `tests/video-assembly/legacy_fixture.py`

</details>

<details>
<summary><b>v0.6.1</b> · 04/12/2026 · Testes(studios): verifica a face da KLIC no portal — <i>Codex (@codex)</i></summary>

- **Autor:** Codex (@codex)
- **Commit:** [`2f4515d8a`](https://github.com/vexel-bot/res/commit/2f4515d8a2d3ca3805359fedbe8f7dcc7378683a)
- **Versão:** `0.6.1` (sem mudança de versão)
- **Tipo:** Testes · escopo `studios`

**Arquivos (1)**

- alterado: `tests/video-assembly/assembly.spec.ts`

</details>

<details>
<summary><b>v0.6.1</b> · 04/12/2026 · Refatoração(studios): organiza acervo e valida a montagem — <i>Codex (@codex)</i></summary>

- **Autor:** Codex (@codex)
- **Commit:** [`ed01f9350`](https://github.com/vexel-bot/res/commit/ed01f93500fb7663250b2c34d374f78f5307a6d1)
- **Versão:** `0.6.1` (antes `0.6.0`)
- **Tipo:** Refatoração · escopo `studios`

**Arquivos (4919)**

- alterado: `.github/workflows/studios-video-assembly.yml`
- alterado: `.gitignore`
- removido: `CLICKO_AUDITORIA_FUNCIONAL_AUDIOVISUAL_2026-10-23.md`
- removido: `CLICKO_ETAPA3_HOMOLOGACAO_STUDIOS_2026-10-22.md`
- removido: `CLICKO_RELATORIO_TECNICO_ATUALIZADO_2026-10-21.md`
- alterado: `"Clicko - Desenvolvimento/01 Produto/Est\303\272dio de V\303\255deo.md"`
- alterado: `Clicko - Desenvolvimento/01 Produto/Mapa do produto.md`
- alterado: `Clicko - Desenvolvimento/02 Planejamento/Roadmap.md`
- alterado: `"Clicko - Desenvolvimento/03 Hist\303\263rico/Devlog.md"`
- adicionado: `Dockerfile.dockerignore`
- alterado: `README.md`
- removido: `STITCH_IMPLEMENTATION_REPORT.md`
- removido: `ai-studios-novo/.env.example`
- removido: `ai-studios-novo/.gitignore`
- removido: `ai-studios-novo/README.md`
- removido: `ai-studios-novo/bun.lock`
- removido: `ai-studios-novo/index.html`
- removido: `ai-studios-novo/metadata.json`
- removido: `ai-studios-novo/package.json`
- removido: `ai-studios-novo/public/assets/aistudio/Imagem_do_ChatGPT_19_de_out._de_2026__20_15_36_9a81667d.png`
- removido: `ai-studios-novo/src/App.tsx`
- removido: `ai-studios-novo/src/components/ParticleSphereCanvas.tsx`
- removido: `ai-studios-novo/src/index.css`
- removido: `ai-studios-novo/src/main.tsx`
- removido: `ai-studios-novo/src/types.ts`
- removido: `ai-studios-novo/src/utils/sphereGenerator.ts`
- removido: `ai-studios-novo/src/utils/voiceAnalyzer.ts`
- removido: `ai-studios-novo/tsconfig.json`
- removido: `ai-studios-novo/vite.config.ts`
- alterado: `backend/app/main.py`
- adicionado: `backend/app/routers/studio_archive.py`
- adicionado: `backend/app/routers/studio_assembly_materials.py`
- alterado: `backend/app/routers/studio_video.py`
- alterado: `backend/app/services/studios/ad_materials.py`
- alterado: `backend/app/services/studios/agent_orchestrator.py`
- alterado: `backend/app/services/studios/assembly_interchange.py`
- alterado: `backend/app/services/studios/craft.py`
- alterado: `backend/app/services/studios/craft_blender.py`
- alterado: `backend/app/services/studios/craft_direction.py`
- alterado: `backend/app/services/studios/craft_motion_reference.py`
- … e mais 4879 arquivos

</details>

<details>
<summary><b>v0.6.0</b> · 04/12/2026 · Funcionalidade(video): acabamento e exportação editável — <i>Codex (@codex)</i></summary>

- **Autor:** Codex (@codex)
- **Commit:** [`974cbd0fb`](https://github.com/vexel-bot/res/commit/974cbd0fbf4c57c6f9a626fe22fe57cd091b5683)
- **Versão:** `0.6.0` (antes `0.5.0`)
- **Tipo:** Funcionalidade · escopo `video`

**Arquivos (19)**

- alterado: `.github/workflows/studios-video-assembly.yml`
- alterado: `"Clicko - Desenvolvimento/01 Produto/Est\303\272dio de V\303\255deo.md"`
- alterado: `Clicko - Desenvolvimento/02 Planejamento/Roadmap.md`
- alterado: `"Clicko - Desenvolvimento/03 Hist\303\263rico/Devlog.md"`
- alterado: `backend/app/domain/studios/video_assembly.py`
- alterado: `backend/app/domain/studios/video_direction.py`
- alterado: `backend/app/providers/studios/assembly_ffmpeg.py`
- adicionado: `backend/app/providers/studios/assembly_finishing.py`
- alterado: `backend/app/providers/studios/direction_media.py`
- alterado: `backend/app/routers/studio_video.py`
- adicionado: `backend/app/services/studios/assembly_interchange.py`
- alterado: `backend/app/services/studios/timeline_editor.py`
- alterado: `backend/app/services/studios/video_direction.py`
- alterado: `backend/requirements.txt`
- adicionado: `backend/tests/test_assembly_finishing.py`
- alterado: `docs/studios/MONEYPRINTERTURBO.md`
- alterado: `src/studios/shared/ProjectFiles.tsx`
- alterado: `src/studios/video/VideoAssemblyStudio.tsx`
- alterado: `workers/media-cpu/Dockerfile`

</details>

<details>
<summary><b>v0.5.0</b> · 04/12/2026 · Funcionalidade(video): analisa cenas, palavras e pausas para decupagem — <i>Codex (@codex)</i></summary>

- **Autor:** Codex (@codex)
- **Commit:** [`f0e8bce4e`](https://github.com/vexel-bot/res/commit/f0e8bce4e4056fa50a6f70328314881ba338b47d)
- **Versão:** `0.5.0` (antes `0.4.0`)
- **Tipo:** Funcionalidade · escopo `video`

**Arquivos (21)**

- alterado: `.github/workflows/studios-video-assembly.yml`
- alterado: `"Clicko - Desenvolvimento/01 Produto/Est\303\272dio de V\303\255deo.md"`
- alterado: `Clicko - Desenvolvimento/02 Planejamento/Roadmap.md`
- alterado: `"Clicko - Desenvolvimento/03 Hist\303\263rico/Devlog.md"`
- alterado: `backend/app/config.py`
- alterado: `backend/app/domain/studios/video_direction.py`
- adicionado: `backend/app/providers/studios/edit_analysis.py`
- adicionado: `backend/app/providers/studios/edit_analysis_runtime.py`
- alterado: `backend/app/routers/studio_direction.py`
- alterado: `backend/app/services/object_storage.py`
- alterado: `backend/app/services/studios/video_direction.py`
- alterado: `backend/app/tasks.py`
- adicionado: `backend/requirements-edit-analysis-linux-x86_64.lock`
- adicionado: `backend/requirements-edit-analysis.txt`
- adicionado: `backend/tests/test_edit_analysis.py`
- alterado: `docs/studios/MONEYPRINTERTURBO.md`
- alterado: `scripts/validation/assembly_queue.py`
- alterado: `src/studios/video/VideoDirectionPanel.tsx`
- alterado: `workers/media-cpu/Dockerfile`
- alterado: `workers/media-cpu/Dockerfile.dockerignore`
- alterado: `workers/media-cpu/worker.manifest.json`

</details>

<details>
<summary><b>v0.4.0</b> · 04/12/2026 · Funcionalidade(video): melhora entrada e recuperação de materiais — <i>Codex (@codex)</i></summary>

- **Autor:** Codex (@codex)
- **Commit:** [`5d5abcbdc`](https://github.com/vexel-bot/res/commit/5d5abcbdca7f5491bd81852ecc7e1e68491e76bc)
- **Versão:** `0.4.0` (antes `0.3.1`)
- **Tipo:** Funcionalidade · escopo `video`

**Arquivos (20)**

- alterado: `.github/workflows/studios-video-assembly.yml`
- alterado: `"Clicko - Desenvolvimento/01 Produto/Est\303\272dio de V\303\255deo.md"`
- alterado: `Clicko - Desenvolvimento/02 Planejamento/Roadmap.md`
- alterado: `"Clicko - Desenvolvimento/03 Hist\303\263rico/Devlog.md"`
- adicionado: `backend/alembic/versions/0029_timeline_delivery_lookup.py`
- alterado: `backend/app/providers/studios/assembly_ffmpeg.py`
- alterado: `backend/app/providers/studios/direction_media.py`
- alterado: `backend/app/routers/assets.py`
- alterado: `backend/app/routers/studio_video.py`
- alterado: `backend/app/services/studios/jobs.py`
- alterado: `backend/app/services/studios/kernel.py`
- alterado: `backend/app/services/studios/timeline_editor.py`
- alterado: `backend/app/services/studios/video_direction.py`
- alterado: `backend/tests/test_video_assembly.py`
- adicionado: `backend/tests/test_video_material_intake.py`
- alterado: `backend/tests/test_video_timeline_real.py`
- alterado: `docs/studios/MONEYPRINTERTURBO.md`
- adicionado: `scripts/validation/assembly_queue.py`
- alterado: `src/studios/video/VideoAssemblyStudio.tsx`
- alterado: `src/studios/video/VideoDirectionPanel.tsx`

</details>

<details>
<summary><b>v0.3.1</b> · 04/12/2026 · Correção(build): sincroniza dependências opcionais no Linux — <i>Codex (@codex)</i></summary>

- **Autor:** Codex (@codex)
- **Commit:** [`047cb3b87`](https://github.com/vexel-bot/res/commit/047cb3b873e675d0a6c466a1b108ffdde4c8bb4a)
- **Versão:** `0.3.1` (antes `0.3.0`)
- **Tipo:** Correção · escopo `build`

**Arquivos (1)**

- alterado: `package-lock.json`

</details>

<details>
<summary><b>v0.3.0</b> · 04/12/2026 · Funcionalidade(video): monta cortes com o motor FFmpeg da Clicko — <i>Codex (@codex)</i></summary>

- **Autor:** Codex (@codex)
- **Commit:** [`893e9297f`](https://github.com/vexel-bot/res/commit/893e9297fecc2e3cf2f507b3b710f9e0bcbcc9d6)
- **Versão:** `0.3.0` (antes `0.2.2`)
- **Tipo:** Funcionalidade · escopo `video`

**Arquivos (21)**

- renomeado: `.github/workflows/studios-video-assembly.yml`
- alterado: `"Clicko - Desenvolvimento/01 Produto/Est\303\272dio de V\303\255deo.md"`
- alterado: `Clicko - Desenvolvimento/02 Planejamento/Roadmap.md`
- alterado: `"Clicko - Desenvolvimento/03 Hist\303\263rico/Devlog.md"`
- alterado: `README.md`
- renomeado: `backend/app/providers/studios/assembly_ffmpeg.py`
- alterado: `backend/app/providers/studios/direction_media.py`
- alterado: `backend/app/providers/studios/direction_scene.py`
- alterado: `backend/app/providers/studios/media_runtime.py`
- alterado: `backend/app/providers/studios/timeline_ffmpeg.py`
- alterado: `backend/app/routers/health.py`
- alterado: `backend/app/routers/studio_video.py`
- alterado: `backend/app/services/studios/timeline_editor.py`
- removido: `backend/scripts/provision_moneyprinterturbo.py`
- renomeado: `backend/tests/test_video_assembly.py`
- alterado: `backend/tests/test_video_direction.py`
- alterado: `backend/tests/test_video_timeline_real.py`
- alterado: `docs/studios/MONEYPRINTERTURBO.md`
- alterado: `src/studios/video/VideoAssemblyStudio.tsx`
- alterado: `workers/media-cpu/Dockerfile`
- alterado: `workers/media-cpu/worker.manifest.json`

</details>

<details>
<summary><b>v0.2.2</b> · 04/12/2026 · Correção(security): protege documentos internos no build público — <i>Codex (@codex)</i></summary>

- **Autor:** Codex (@codex)
- **Commit:** [`39657673e`](https://github.com/vexel-bot/res/commit/39657673ef6ea00cff8b028fa280f968c1a5e99c)
- **Versão:** `0.2.2` (antes `0.2.1`)
- **Tipo:** Correção · escopo `security`

**Arquivos (3)**

- removido: `public/Auditoria_Completa_Clicko_Studio.docx`
- alterado: `scripts/private-files.test.mjs`
- alterado: `vite.config.ts`

</details>

<details>
<summary><b>v0.2.1</b> · 03/12/2026 · Correção(video): aplica teto aprovado à avaliação com Claude — <i>Codex (@codex)</i></summary>

- **Autor:** Codex (@codex)
- **Commit:** [`3277628fc`](https://github.com/vexel-bot/res/commit/3277628fcbf25665501820eb9ad172105052a334)
- **Versão:** `0.2.1` (antes `0.2.0`)
- **Tipo:** Correção · escopo `video`

**Arquivos (5)**

- alterado: `"Clicko - Desenvolvimento/01 Produto/Est\303\272dio de V\303\255deo.md"`
- alterado: `"Clicko - Desenvolvimento/02 Planejamento/Plano de evolu\303\247\303\243o audiovisual da Clicko.md"`
- alterado: `"Clicko - Desenvolvimento/03 Hist\303\263rico/Devlog.md"`
- alterado: `backend/app/services/studios/video_direction.py`
- alterado: `backend/tests/test_video_direction.py`

</details>

<details>
<summary><b>v0.2.0</b> · 03/12/2026 · Funcionalidade(video): completa validação do plano audiovisual — <i>Codex (@codex)</i></summary>

- **Autor:** Codex (@codex)
- **Commit:** [`de018bb26`](https://github.com/vexel-bot/res/commit/de018bb26066ec1c1d8c0c0cb22cde1b07e433bc)
- **Versão:** `0.2.0` (antes `0.1.0`)
- **Tipo:** Funcionalidade · escopo `video`

**Arquivos (15)**

- alterado: `"Clicko - Desenvolvimento/01 Produto/Est\303\272dio de V\303\255deo.md"`
- adicionado: `"Clicko - Desenvolvimento/02 Planejamento/Plano de evolu\303\247\303\243o audiovisual da Clicko.md"`
- alterado: `Clicko - Desenvolvimento/02 Planejamento/Roadmap.md`
- alterado: `"Clicko - Desenvolvimento/03 Hist\303\263rico/Devlog.md"`
- alterado: `backend/app/domain/studios/video_direction.py`
- alterado: `backend/app/providers/studios/direction_media.py`
- alterado: `backend/app/providers/studios/direction_scene.py`
- alterado: `backend/app/routers/studio_direction.py`
- adicionado: `backend/app/services/studios/motion_catalog.json`
- alterado: `backend/app/services/studios/video_direction.py`
- alterado: `backend/app/services/studios/video_repertoire.py`
- alterado: `backend/tests/test_video_direction.py`
- alterado: `src/studios/video/VideoDirectionPanel.tsx`
- alterado: `workers/direction-render/Dockerfile`
- adicionado: `workers/direction-render/verify-lock.mjs`

</details>

<details>
<summary><b>v0.1.0</b> · 03/12/2026 · Funcionalidade(video): adiciona direção audiovisual ao estúdio — <i>Codex (@codex)</i></summary>

- **Autor:** Codex (@codex)
- **Commit:** [`340aefb57`](https://github.com/vexel-bot/res/commit/340aefb571f94798cdefb57d6291381fc6639710)
- **Versão:** `0.1.0` (antes `0.0.0`)
- **Tipo:** Funcionalidade · escopo `video`

**Arquivos (23)**

- alterado: `"Clicko - Desenvolvimento/01 Produto/Est\303\272dio de V\303\255deo.md"`
- alterado: `Clicko - Desenvolvimento/02 Planejamento/Roadmap.md`
- alterado: `"Clicko - Desenvolvimento/03 Hist\303\263rico/Devlog.md"`
- adicionado: `backend/alembic/versions/0028_video_direction_revisions.py`
- adicionado: `backend/app/domain/studios/video_direction.py`
- alterado: `backend/app/models.py`
- adicionado: `backend/app/providers/studios/direction_media.py`
- adicionado: `backend/app/providers/studios/direction_scene.py`
- adicionado: `backend/app/routers/studio_direction.py`
- alterado: `backend/app/routers/studio_video.py`
- adicionado: `backend/app/services/studios/video_direction.py`
- adicionado: `backend/app/services/studios/video_repertoire.py`
- alterado: `backend/app/studio_routes.py`
- adicionado: `backend/tests/test_video_direction.py`
- alterado: `backend/tests/test_video_frontend_contract.py`
- alterado: `server/studios/proxy.ts`
- alterado: `src/studios/video/VideoAssemblyStudio.tsx`
- adicionado: `src/studios/video/VideoDirectionPanel.tsx`
- adicionado: `workers/direction-render/.gitattributes`
- adicionado: `workers/direction-render/Dockerfile`
- adicionado: `workers/direction-render/package-lock.json`
- adicionado: `workers/direction-render/package.json`
- adicionado: `workers/direction-render/render.sh`

</details>

<details>
<summary><b>v0.0.0</b> · 02/12/2026 · Documentação(readme): stack em tabela e remove emojis — <i>Raphael Sparda (@raphasparda)</i></summary>

- **Autor:** Raphael Sparda (@raphasparda)
- **Commit:** [`931b006d0`](https://github.com/vexel-bot/res/commit/931b006d03a703d4d827bd9f1ad1fe81797e0430)
- **Versão:** `0.0.0` (sem mudança de versão)
- **Tipo:** Documentação · escopo `readme`

**Descrição**

> - Stack e ferramentas em tabela com camada, ícones e detalhes
> - Remove emojis dos títulos e do dropdown de quebra de compatibilidade
> 
> Co-Authored-By: Claude Sonnet 5.5 &lt;noreply@anthropic.com&gt;

**Arquivos (2)**

- alterado: `README.md`
- alterado: `scripts/devlog.mjs`

</details>

<details>
<summary><b>v0.0.0</b> · 02/12/2026 · Documentação(readme): enxuga seções, adiciona ícones na stack e sobe o devlog — <i>Raphael Sparda (@raphasparda)</i></summary>

- **Autor:** Raphael Sparda (@raphasparda)
- **Commit:** [`d92ce3f08`](https://github.com/vexel-bot/res/commit/d92ce3f08e62f7aad6d4f1b2131360c7a2e4ae4c)
- **Versão:** `0.0.0` (sem mudança de versão)
- **Tipo:** Documentação · escopo `readme`

**Descrição**

> - Remove Arquitetura, Estrutura, Começando, Scripts e Verificação
> - Stack com ícones por camada
> - Devlog em dropdown movido para o topo
> 
> Co-Authored-By: Claude Sonnet 5.5 &lt;noreply@anthropic.com&gt;

**Arquivos (1)**

- alterado: `README.md`

</details>

Histórico completo por versão no [CHANGELOG](CHANGELOG.md).
<!-- devlog:end -->

> Contexto e evidências por entrega ficam no [devlog narrativo](Clicko%20-%20Desenvolvimento/03%20Hist%C3%B3rico/Devlog.md) do cofre.

---

## Visão geral

A **Clicko AI Studios** reúne estúdios de **imagem**, **vídeo** e **publicidade** em uma única aplicação. A KLIC, assistente global da Clicko, conversa com o usuário e aciona os fluxos de criação, edição e montagem.

- **Identidade e permissões** pertencem à sessão Clicko. O navegador nunca recebe chaves de provedores.
- **Montagem de vídeo.** O motor FFmpeg recebe os cortes, transições, legendas e a mixagem do plano de edição. O projeto entrega MP4 e sequência editável. Projetos Craft anteriores ficam disponíveis para consulta e download.
- **Execução local.** `npm run dev:local` usa um perfil isolado em loopback, com provedores pagos desabilitados no fluxo padrão. As avaliações pagas requerem configuração explícita. A direção Claude exige uma credencial no servidor, um espaço autorizado e um teto contabilizado antes da chamada. O teto padrão de avaliação é US$ 2 quando o operador habilita esse fluxo.
- **Revisão humana.** O Claude dirige a edição. A Clicko registra a proposta e executa a montagem solicitada no Estúdio.

## Stack e ferramentas

| Camada | Tecnologias | Detalhes |
| --- | --- | --- |
| **Frontend** | <img src="https://img.shields.io/badge/React-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React" /> <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" /> <img src="https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" /> <img src="https://img.shields.io/badge/Tailwind%20CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind%20CSS" /> | React 19, TypeScript 5.8, Vite 6, Tailwind CSS 4, lucide-react, react-markdown + remark-gfm |
| **BFF (Node)** | <img src="https://img.shields.io/badge/Node.js-5FA04E?style=flat-square&logo=nodejs&logoColor=white" alt="Node.js" /> <img src="https://img.shields.io/badge/Express-000000?style=flat-square&logo=express&logoColor=white" alt="Express" /> | Express 4, `tsx`, `esbuild`, `openapi-fetch`, `pg`, `sharp`, `exceljs`, `mammoth`, `pdf-parse`, `fflate` |
| **Serviço de mídia e jobs** | <img src="https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python" /> <img src="https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" /> <img src="https://img.shields.io/badge/SQLAlchemy-D71F00?style=flat-square&logo=sqlalchemy&logoColor=white" alt="SQLAlchemy" /> <img src="https://img.shields.io/badge/Celery-37814A?style=flat-square&logo=celery&logoColor=white" alt="Celery" /> | Python 3.12, FastAPI, Uvicorn, SQLAlchemy 2, Alembic, Pydantic Settings, Celery, httpx, Pillow, boto3 |
| **Dados** | <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" /> <img src="https://img.shields.io/badge/Redis-DC382D?style=flat-square&logo=redis&logoColor=white" alt="Redis" /> <img src="https://img.shields.io/badge/SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white" alt="SQLite" /> <img src="https://img.shields.io/badge/S3-569A31?style=flat-square&logo=amazons3&logoColor=white" alt="S3" /> | PostgreSQL com pgvector, Redis (filas Celery), SQLite no perfil DEV, armazenamento compatível com S3 |
| **IA, voz e mídia** | <img src="https://img.shields.io/badge/Gemini-8E75B2?style=flat-square&logo=googlegemini&logoColor=white" alt="Gemini" /> <img src="https://img.shields.io/badge/Cloud%20TTS-4285F4?style=flat-square&logo=googlecloud&logoColor=white" alt="Cloud%20TTS" /> <img src="https://img.shields.io/badge/FFmpeg-007808?style=flat-square&logo=ffmpeg&logoColor=white" alt="FFmpeg" /> | `@google/genai`, Google Cloud Text-to-Speech, conexões LLM configuráveis, motor de montagem Clicko com FFmpeg/FFprobe (H.264/AAC) |
| **Autenticação** | <img src="https://img.shields.io/badge/JWT-000000?style=flat-square&logo=jsonwebtokens&logoColor=white" alt="JWT" /> | PyJWT, bcrypt, ponte assinada Express para FastAPI |
| **Testes e qualidade** | <img src="https://img.shields.io/badge/Playwright-2EAD33?style=flat-square&logo=playwright&logoColor=white" alt="Playwright" /> <img src="https://img.shields.io/badge/pytest-0A9EDC?style=flat-square&logo=pytest&logoColor=white" alt="pytest" /> <img src="https://img.shields.io/badge/Ruff-D7FF64?style=flat-square&logo=ruff&logoColor=black" alt="Ruff" /> <img src="https://img.shields.io/badge/axe--core-663399?style=flat-square&logo=axe&logoColor=white" alt="axe--core" /> | Node test runner, Playwright, axe-core (acessibilidade), pytest, Ruff, `tsc --noEmit` |
| **Infra e documentação** | <img src="https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker" /> <img src="https://img.shields.io/badge/GitHub%20Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white" alt="GitHub%20Actions" /> <img src="https://img.shields.io/badge/Obsidian-7C3AED?style=flat-square&logo=obsidian&logoColor=white" alt="Obsidian" /> | Docker (multi-stage, Node 22 Alpine), GitHub Actions, cofre Obsidian *Clicko — Desenvolvimento* |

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

- [Estúdio de Vídeo](docs/studios/MONEYPRINTERTURBO.md) · [Acervo técnico e recuperação](docs/studios/archive/README.md)
- [Etapa 6](docs/plans/2026-12-04-etapa-6-limpeza-clicko.md)
- [Documentação central do sistema](docs/evolution/2026-10-29-documentacao-sistema.md) — áreas, arquitetura, fluxos, operação e pendências
- [Cofre Clicko — Desenvolvimento](Clicko%20-%20Desenvolvimento/00%20In%C3%ADcio.md) — mapa do produto, roadmap e devlog (abra como cofre no Obsidian)
- [README histórico](docs/historico/README-anterior.md) — Motion Gemini experimental, revisão dos Studios, auditorias, Craft, governança financeira e relatórios de etapas anteriores
- [Regras de marca](CLICKO-BRAND.md) · [Autenticação](docs/AUTHENTICATION.md) · [Governança e persistência](docs/GOVERNANCE-PERSISTENCE.md)

## Verificação do Estúdio

Com Node 22, Python 3.11, FFmpeg e ffprobe no caminho de execução, instale as dependências com `npm ci` e `python -m pip install -r backend/requirements-dev.txt`. Prepare também o ambiente local `.venv` com as dependências do backend usadas pela Clicko. Instale Chromium com `npx playwright install chromium`. Execute `npm run verify:studios`.

O comando roda as suítes Node, a verificação da distribuição, os cinco testes do Devlog, os testes Python do fluxo de vídeo e a montagem com consulta ao acervo pelo navegador. O resumo fica em `test-results/studios-verification/resumo.json`. Falhas ou testes obrigatórios pulados encerram a verificação com erro. As suítes específicas de outros módulos continuam disponíveis em seus comandos e configurações.
