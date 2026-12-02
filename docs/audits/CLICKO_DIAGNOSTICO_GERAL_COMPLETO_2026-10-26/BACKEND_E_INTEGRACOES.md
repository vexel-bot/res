# Backend, integrações e contratos — análise por família

Data: 26/10/2026. Complementa o inventário integral [ENDPOINTS.md](ENDPOINTS.md). Métodos/rotas exatos, handler e dependências estão naquele catálogo. Nenhuma operação destrutiva, chamada de inferência, OAuth externo ou pagamento foi executado. `HTTP 200` de capabilities não é execução do recurso anunciado.

## Superfícies de API e identidade

| Superfície | Contrato e autenticação | Dependências | Observado / falha | Impacto e cobertura |
| --- | --- | --- | --- | --- |
| Express `server.ts` | Cookie opaco; contexto autenticado; RBAC no BFF; proxy Studios antes do parser JSON | Node, governança, chaves internas, backend | 3018 ativo; saúde e leituras de governança 200 | Testes Node aprovados; não equivale a homologação comercial |
| `app.main:app` Nexus | JWT próprio, auth/register/login e memberships | SQLAlchemy, banco, token secret, Redis em produção | Importação e coleta de 269 registros; não é o app servido em 8018 | Vários contratos legados divergem dos providers atuais; ver todas as falhas Python |
| `app.studio_app:app` | JWT bridge HS256, emissor/audiência/tipo/exp/iat, UUID derivado de usuário+workspace+cliente; 191 registros | BFF assinado, banco Studios | Bridge/session 200; sem sessão 401 | Não aceitar JWT Nexus como bypass automático do bridge |
| `/internal/finance/*` | JWT de serviço separado, audiência `clicko-finance`, contexto original comercial | Ledger nas mesmas linhas de job, tarifas versionadas e limites | Inspeção e testes; nenhuma reserva real feita nesta auditoria | Não acessível como simples endpoint de navegador; testes de isolamento e idempotência |

Os dois apps Python compartilham a maior parte das rotas Studios. Não há evidência de 460 APIs distintas nem de uma malha de microsserviços operacional. Há um BFF e um serviço Python local; workers de produção são processos opcionais previstos em código.

## Famílias de negócio

| Família / arquivos | Finalidade e comportamento esperado | Resultado atual | Falhas / pendência | Frontend afetado |
| --- | --- | --- | --- | --- |
| `server/governance.ts` | Cadastro, sessão, perfil, equipe, clientes, planos, licenças, aprovação, consumo | Leituras DEV 200; armazenamento JSON atômico; sessão local restrita a loopback | Sem e-mail transacional configurado; fluxo comercial ponta a ponta não executado; store de servidor único | Login, Equipe, Clientes, Configurações, Assinatura |
| `server/integrations/*` | OAuth, scopes, token cifrado, publicação idempotente, agendamento e métricas | Configuração presente para parte dos provedores; **zero conexões reais** | App review/scopes/contas/callback público ausentes nesta validação; DEV bloqueia mutações sociais externas | Conexões, Calendário, Analytics |
| `server/klic/*`, `/api/ai/*` | Chat/stream, contexto, anexos, memória, ferramentas, copy, briefing/radar | Provedor Gemini configurado; chamadas Node bloqueadas no perfil DEV | Configuração não comprova inferência; TTS indisponível; não repetir chamadas | KLIC, Copy, Estratégia, assistente flutuante |
| `routers/studios.py` (98 registros) | Documentos canônicos, revisões, jobs, edição contextual, geração/planejamento e contratos de produção | 17 documentos, 33 jobs no recorte; camada local persistida | Muitas capacidades avançadas dependem de runtimes/qualificação; não generalizar de um MP4 para todas as operações | Studios e Biblioteca |
| `routers/studio_video.py` | Capabilities, timeline, render e biblioteca MP4 | FFmpeg timeline disponível, 14 exports existentes | Endpoint de capacidade de geração de cenas excedeu o teto de leitura de 20 s; causa não isolada | Criar/Editar Vídeo, Motion |
| `routers/studio_agents.py` | Papéis, conexões, proposta de plano, aplicação e escopo | Agentes visual/audiovisual `local_tools`, sem modelo/conexão | Não são LLMs atuais; inferência real especializada pendente | Produção local/KLIC |
| `routers/motion_gemini.py` | Configuração DEV isolada, catálogo, proteção de teste | Credencial existe, experimento habilitado, inferência não pronta | Recibo Free Tier vencido; catálogo antigo; 3 falhas reais históricas sem sucesso | Painel experimental Motion |
| `routers/studio_craft.py` | Documentos nativos, comandos, engines, jobs, conexões | Todos os três motores retornam `craft_runtime_error` | Fonte presente, adapters/binários/runtimes operacionais ausentes | PhotoCraft/FilmCraft/EffectCraft avançados |
| `routers/studio_department.py` | Produção editorial, kits/carrosséis e artefatos | Contratos/handlers presentes | Dependência de motores; nenhum carrossel nativo homologado neste ambiente | Produção editorial, publicidade |
| `routers/editing_resources.py` (32 registros) | Catálogo de recursos, importação, direitos, identidade, referências e qualificações | Handler real, controles de autorização | Credenciais, direitos, benchmark e engines condicionais; ler capability antes de prometer | Painéis de materiais e identidade |
| `routers/assets.py` | Upload, metadados, bytes autenticados, download, exclusão com retenção | 27 assets visíveis no escopo DEV; mídia MP4 existente legível | Nenhum teste destrutivo; backup/restore e varredura completa de órfãos não executados | Biblioteca, importação, exportações |
| Nexus `workspaces`, `workspace_features` | Workspaces, clientes, marca, comentários, atividades, aprovações | Código + testes; parte da API não é consumida diretamente pela SPA atual | Coexistência com governança BFF e estado Operations exige mapa autoritativo | CRM, campanhas, calendário |
| Nexus `posts`, `campaigns`, `creatives`, `history`, `analytics` | CRUD e histórico de conteúdo | Backend implementado; nem todo handler está ligado à SPA | UI Operations guarda parte do estado em localStorage, não nesses endpoints | Conteúdo/planejamento |
| Nexus `knowledge`, `radar`, `ai`, `jobs`, `bootstrap` | Conhecimento, busca contextual, radar, tarefas/IA | Código e esquemas presentes, extensões opcionais | Nenhuma inferência/embedding/feed externo novo; pgvector/configuração não qualificados | Estratégia/Radar e módulos backend-only |
| `studio_engine_qualification.py` | Qualificação de motores definida em arquivo | Não consta no conjunto de routers montados auditado | Não confundir arquivo com API acessível | Recursos de qualificação ainda sem entrada efetiva |

## Renderização local versus registries aposentados

`providers/studios/video_render.py` mantém um registry vazio para leitura legada; HyperFrames, Remotion, Motion Canvas e Alight não podem ser reativados por flags. O validador de `config.py` força essas flags a falso. Isso **não remove** a execução local canônica por `contextual_render.py`, `services/studios/video_render.py` e primitivas Pillow de `providers/studios/local_composition.py`.

O compilador local não recebe expressões FFmpeg ou código arbitrário do usuário/modelo. Os contratos restringem camadas, assets, dimensões, duração e propriedades animáveis. Recursos avançados recusados explicitamente não devem ser apresentados como executados: tracking, rotoscopia, máscara temporal, speed ramp, estabilização e 3D constam como indisponíveis no renderer contextual.

## Persistência, transações e filas

- Python: SQLAlchemy; SQLite no DEV e PostgreSQL exigido para produção. Revisões e jobs persistem no banco. Migrações 0001–0027 presentes; a criação automática de tabelas DEV não comprova aplicação de todas as migrações em produção.
- BFF: `AtomicJsonStore` limita snapshots a 50 MiB, usa lock exclusivo, checa escritor concorrente, fsync/rename e conserva `.previous`. Falha segura em conflito; lock residual exige intervenção. Não fornece por si só múltiplos escritores/replicação/backup remoto.
- Operations e Jornadas: parte da produção editorial, campanhas e jornadas fica no navegador por workspace. Não há sincronização automática universal com o banco Studios/Nexus.
- DEV: `ThreadPoolExecutor(max_workers=2)` e capacidade limitada; banco registra jobs. A fila em memória não é durável nem substitui broker de produção.
- Produção prevista: Celery/Redis, filas isoladas, manifestos de worker e digests. Não há broker/worker qualificado ativo neste recorte. Jobs interrompidos não devem reenviar inferência cujo resultado seja desconhecido.

## Segurança e tratamento de falhas

Proteções presentes no código: Pydantic `extra=forbid` e bounds; checagem de workspace e asset; seleção de camadas; revisão otimista; JWT interno; cifragem Fernet para conexões LLM vinculada a tenant/endpoint; AES-GCM para tokens sociais; download de recursos HTTPS com allowlist, DNS público fixado, redirecionamentos revalidados e limite de bytes; uploads com validação/probe; strings do provedor não expostas nos diagnósticos Gemini; reservas mensais globais/workspace/usuário/modelo e manutenção de holds incertos.

Limites: a proteção de SSRF inspecionada em `providers/studios/resource_download.py` não certifica automaticamente todo fetch do repositório. CORS/CSRF/XSS foram inspecionados e parcialmente testados por suítes; não houve pentest externo. Parser JSON Express anterior à autenticação está na faixa vulnerável do advisory SEC-01. Rate limiting de login em `governance.ts` é Map em processo (8 tentativas/15 min), não rate limit distribuído. Middleware Python usa Redis em produção e fecha auth/mutações quando necessário; a disponibilidade desse Redis não foi homologada.

## Interpretação da cobertura

Cada endpoint possui fonte e dependências em ENDPOINTS.md. Testes candidatos por nome/literal não provam cobertura de todos os branches. Testes FastAPI com ASGI transport exercitam contratos e banco temporário, mas mock de provedor não é Google, pagamento, OAuth, GPU ou Craft real. A lista individual de falhas Python e ocorrências Ruff é parte desta entrega; nenhuma foi apagada, corrigida ou reclassificada como sucesso apenas por ser antiga.
