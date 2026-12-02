# Testes e validações consolidados — 26/10/2026

## Resultados reproduzíveis

| Comando/recorte | Resultado | Alcance / limite |
| --- | --- | --- |
| npm test | 278 + 2 = **280 pass**,0fail/skip | Node/SSR/contratos/segurança; inclui doubles, não inferência real |
| node --import tsx --test tests/unit/craftState.test.ts | **7 pass** | Fora do discovery npm principal |
| node --test scripts/dev-local-control.test.mjs scripts/dev-reset.test.mjs | **4 pass** | Apenas fixtures privadas próprias; não resetou perfil real |
| Total Node dos três recortes não sobrepostos | **291 pass**,0fail | Não somar novamente os2 testes privados |
| npm run lint | **Aprovado** | tsc --noEmit; não ESLint |
| npm run build | **Aprovado**, Vite13,24 s + esbuild | Gera dist local; não deploy |
| pytest backend/tests (guardado) | **950 pass,277 fail,112 skip,0 errors**;1339 casos;1851,52 s | Banco temporário; não confundir com antigo recorte verde |
| Reteste só dos102 skips de mídia, PATH local | **2 pass,4 fail,96 erros de setup**,0skip;89,31 s | Todos pertencem aos112 skips acima; não são102 novos casos |
| Leitura consolidada dos1339IDs com o reteste no lugar dos102 skips | **952 pass,281 fail,96 erros de setup,10 skip** | União de duas execuções/ambientes, não resultado de uma única suíte homogênea |
| pytest scripts/craft/test_mirror.py | **5 pass**;4,94 s | Repositórios de fixture temporários; nenhum commit no checkout do produto |
| Ruff backend/app backend/tests --output-format json | **319 ocorrências**, exit1 | Todas em backend/tests; app sem ocorrências neste comando; sem --fix |
| pip check | **Aprovado** | Consistência de dependências, não scan CVE |
| npm audit --json | **1 HIGH** body-parser | Sem audit fix nem payload ofensivo |
| provenance.py sem --write | **Aprovado** | Blobs/modes dos pins; não execução Craft |
| npm run validate:production | **Falhou** | .env local não cumpre requisitos de produção |
| API/DB/mídia/browser | **Parcial**, ver abaixo | Leituras reais + inspeções; não E2E externo |

## Falhas globais: classificação sem ocultar

Das277 falhas,244 traces contêm FileNotFoundError (políticas, corpora, inventários, manifestos, workers ou evidências de qualificação ausentes);33 têm outros erros de importação/contrato/runtime/assert. Isso não significa que todas sejam “apenas configuração”. Falhas de API como410,422,503, símbolos aposentados, role de camada e caminho sem mídia precisam decisão/reprodução própria.

Nenhum trace global mostrou AUDIT_EXTERNAL_NETWORK_BLOCKED. A restrição foi mantida e não se liberou rede/inferência para obter sucesso. Os112 skips originais eram96 “FFmpeg integration runtime unavailable”,4 “FFmpeg binaries unavailable”,2 “FFmpeg binary unavailable”,8 de worker Motion Canvas ausente e2 de cv2 ausente. A rodada suplementar revelou o segundo gargalo: fixtures exigem libx264 ausente no build LGPL local, enquanto o produto seleciona libopenh264. Restaram10 skips de dependências não instaladas; nenhum foi mascarado.

Cada falha global tem ID, erro, causa confirmada/hipótese, impacto e correção em [TESTES_PYTHON.md](TESTES_PYTHON.md). Cada caso suplementar está em [TESTES_MEDIA_COMPLEMENTARES.md](TESTES_MEDIA_COMPLEMENTARES.md). Todas as319 ocorrências de lint estão em [LINT_PYTHON.md](LINT_PYTHON.md):225F401,74E501,14I001,5E731,1F841. F401 em fixture pode ter efeito de registro; não remover cegamente.

## Comparação histórica verificada por XML

Comparado com .codex-runtime/technical-audit-2026-10-21/backend-full.xml, normalizando o prefixo do módulo: os277 IDs globais atuais já falhavam antes; não surgiram IDs de falha novos no recorte global padrão. Os2 casos que deixaram de falhar são test_ugc_ad_acceptance::test_ffmpeg_animatic_has_expected_geometry_and_duration e test_visual_quality_program::test_indicator_is_flagged_and_owner_only. O recorte antigo tinha1229 casos (838/279/112); o atual1339 (950/277/112),110 casos a mais. Isso não prova ausência de regressão nos paths não exercitados e não inclui a nova rodada que expôs100falhas/setup antes pulados.

O relatório de25/10 usava96 Python focais; seus resultados não devem ser comparados como se fossem1339globais. Node passou de229 em21/10 para280 no runner atual; os11 extras desta auditoria são recortes explícitos. Ruff histórico de backend/app não é o mesmo escopo que app+tests atual.

## Recortes relevantes dentro do global (não somar de novo)

| Módulo | Pass/fail/skip | Natureza |
| --- | --- | --- |
| test_api | {'pass': 9} | In-process/mocks quando usados; real FFmpeg nos testes explicitamente real_* e media_final_validation |
| test_clicko_studio_bridge | {'pass': 3} | In-process/mocks quando usados; real FFmpeg nos testes explicitamente real_* e media_final_validation |
| test_object_storage | {'pass': 7} | In-process/mocks quando usados; real FFmpeg nos testes explicitamente real_* e media_final_validation |
| test_rate_limit | {'pass': 2} | In-process/mocks quando usados; real FFmpeg nos testes explicitamente real_* e media_final_validation |
| test_local_agents | {'pass': 8} | In-process/mocks quando usados; real FFmpeg nos testes explicitamente real_* e media_final_validation |
| test_motion_plan_compiler | {'pass': 26} | In-process/mocks quando usados; real FFmpeg nos testes explicitamente real_* e media_final_validation |
| test_motion_gemini_experimental | {'pass': 36} | In-process/mocks quando usados; real FFmpeg nos testes explicitamente real_* e media_final_validation |
| test_media_final_validation | {'pass': 6} | In-process/mocks quando usados; real FFmpeg nos testes explicitamente real_* e media_final_validation |

O teste test_local_agents::test_real_text_to_motion_mp4_change_title_second_export_and_preservation passou: usa FFmpeg real, exporta uma composição determinística, altera título e verifica segunda saída/preservação. test_media_final_validation contém testes de áudio original/mute e render real com o encoder suportado. Os26 casos do compiler são fixture offline declarada; os36 Gemini experimentais validam contratos/transportes simulados/admission, não resposta real do Google.

## API real — todas as leituras desta amostra

| Método | Rota | HTTP/estado | ms | Interpretação |
| --- | --- | --- | --- | --- |
| GET | /api/health | 200 | 50 | Leitura real; capability não executa geração |
| GET | /api/ready | 200 | 352 | Leitura real; capability não executa geração |
| GET | /api/capabilities | 200 | 29 | Leitura real; capability não executa geração |
| GET | /api/development/status | 200 | 223 | Leitura real; capability não executa geração |
| GET | /api/klic/voice/capabilities | 200 | 73 | Leitura real; capability não executa geração |
| GET | /api/governance/workspace | 200 | 85 | Leitura real; capability não executa geração |
| GET | /api/governance/clients | 200 | 80 | Leitura real; capability não executa geração |
| GET | /api/governance/users | 200 | 75 | Leitura real; capability não executa geração |
| GET | /api/governance/licenses | 200 | 73 | Leitura real; capability não executa geração |
| GET | /api/governance/usage | 200 | 75 | Leitura real; capability não executa geração |
| GET | /api/governance/subscription | 200 | 67 | Leitura real; capability não executa geração |
| GET | /api/governance/audit-logs | 200 | 86 | Leitura real; capability não executa geração |
| GET | /api/integrations/providers | 200 | 68 | Leitura real; capability não executa geração |
| GET | /api/integrations/connections | 200 | 79 | Leitura real; capability não executa geração |
| GET | /api/v1/studios/v1/bridge/session | 200 | 153 | Leitura real; capability não executa geração |
| GET | /api/v1/studios/v1/capabilities?workspace_id=<scope> | 200 | 130 | Leitura real; capability não executa geração |
| GET | /api/v1/studios/v1/video/capabilities?workspace_id=<scope> | 200 | 199 | Leitura real; capability não executa geração |
| GET | /api/v1/studios/v1/scene-generation-capability?workspace_id=<scope> | timeout | 20007 | Leitura real; capability não executa geração |
| GET | /api/v1/studios/v1/editing/capabilities?workspace_id=<scope> | 200 | 896 | Leitura real; capability não executa geração |
| GET | /api/v1/studios/v1/editing/hybrid-capabilities?workspace_id=<scope> | 200 | 503 | Leitura real; capability não executa geração |
| GET | /api/v1/studios/v1/editing/usage?workspace_id=<scope> | 200 | 410 | Leitura real; capability não executa geração |
| GET | /api/v1/studios/v1/craft/engines | 200 | 621 | Leitura real; capability não executa geração |
| GET | /api/v1/studios/v1/agents/roles?workspace_id=<scope> | 200 | 117 | Leitura real; capability não executa geração |
| GET | /api/v1/studios/v1/craft/llm-connections?workspace_id=<scope> | 200 | 121 | Leitura real; capability não executa geração |
| GET | /api/v1/studios/v1/agents/motion-gemini?workspace_id=<scope> | 200 | 330 | Leitura real; capability não executa geração |
| GET | /api/v1/studios/v1/documents?workspace_id=<scope> | 200 | 385 | Leitura real; capability não executa geração |
| GET | /api/v1/studios/v1/jobs?workspace_id=<scope>&limit=100 | 200 | 183 | Leitura real; capability não executa geração |
| GET | /api/v1/studios/v1/documents (without session) | 401 | — | Leitura real; capability não executa geração |
| GET | /api/governance/auth/session (forwarded header) | 403 | — | Leitura real; capability não executa geração |

O timeout de scene-generation-capability é do cliente de auditoria (20,007s), não um HTTP503 confirmado. Fonte local_diffusion.capability pode executar preflight por perfil com timeout30s cada; incompatibilidade de latências é risco, mas a causa desta amostra não foi isolada. OsHTTP401/403 negativos foram deliberados e corretos.

## Banco e mídia reais

SQLite aberto read-only: quick_check ok,0 violações de FK;17 documentos,27 assets,33 jobs. Sem alembic_version; nenhuma migração/reset. Fixture MP4 existente: H264/AAC,5s,1280×720,24fps,120quadros,157664bytes;15 amostras não pretas e3 imagens distintas na decodificação desta auditoria. Player carregou metadata; teste de reprodução e telas está descrito nas evidências de UI. Não é saída Gemini.

## Testes não executados / bloqueios

Não foram rodados os specs Playwright por um runner separado: a conferência de navegador foi feita exclusivamente pelo controle autorizado de UI, em amostra documentada. Não houve ensaio de todos os modais/ambos temas/voz/toque/carga. Sem runtimes Craft, não se executaram builds pesados/WASM/nativeacceptance como se fossem disponíveis. S3/Postgres/Redis/OAuth/Stripe/SMTP/Google inferência não receberam homologação remota. Sem pip-audit/cargo-audit, não houve scan SCA completo Python/Rust. Nenhum destes itens conta como aprovado.

## Preservação

Comparação SHA-256 de836 arquivos de produto/testes com o baseline privado: **0 alterados** por esta auditoria. Git tracked manteve as15 modificações preexistentes, relatórios/arquivos novos do usuário foram preservados. Branch e HEAD não mudaram; upstream local em cache0ahead/0behind, **sem fetch**, portanto não se afirma atualização remota ao vivo. `git diff --check` não apontou whitespaceerror (avisos CRLF preexistentes). Nenhum commit/push/deploy.
