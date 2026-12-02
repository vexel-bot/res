# Frontend — telas, subáreas, formulários e UX

## Método e limites

Rotas identificadas em `src/App.tsx` e `src/studios/studioNavigation.ts`, confrontadas com componentes e APIs. Navegador disponível; capturas e árvores DOM privadas em `.codex-runtime/audit-2026-10-26/`. Viewports de auditoria: desktop 1440×900, tablet 768×1024, celular 390×844. A medição de ausência de overflow horizontal não prova que todos os controles estejam confortáveis ou que todos os modais tenham sido homologados. Não foram submetidos formulários comerciais nem gerados projetos novos no perfil persistente.

Cada ficha abaixo contém os 15 itens solicitados: nome/finalidade, rota, componentes, dados, ações, formulário, validação, API, operacionalidade, incompletude, desabilitados, erros, UX, responsividade e dependência. Os fatos transversais valem para todas as fichas; exceções estão explícitas.

### Regras transversais

- Entrada: `AuthContext` verifica sessão; `GovernanceContext` carrega permissões; `OperationsContext` fornece contexto editorial e parte do estado em localStorage. O spinner de sessão/módulo foi observado durante navegação, mas não houve prova de travamento permanente. Capturas prematuras foram descartadas da conclusão.
- Acesso: sidebar e Studios filtram módulos; assinatura/licença e RBAC também devem ser verificados no servidor. Esconder botão não substitui autorização.
- Feedback: `GovernanceFeedback`, loaders, vazios e mensagens locais; nem todos os erros usam `role=alert`. Ausência de alert DOM não certifica acessibilidade.
- Formulários: HTML/React valida campos e bloqueia ações básicas; validação autoritativa é backend. Testes de clique com efeitos persistentes não foram feitos nesta auditoria, salvo execução automatizada com dados temporários.
- Estilo: fonte de sistema, preto/branco/cinza, coral/tangerina; azul KLIC. Não houve redesign nem mudança de tema salvo inspeção de código. Homologação visual integral de light mode permanece pendente.
- Responsividade: Dashboard e Motion vistos nos três tamanhos; demais páginas têm inspeção CSS/componentes e amostra desktop quando registrada. Não declarar todos os submodais mobile aprovados.

Achado concreto nas capturas Motion de 390 e 768 px: cartão de plano cortado na sidebar compacta, com texto/botão incompletos. Há clipping interno mesmo quando `scrollWidth === clientWidth`. Classificação UX-04/P2, sem correção nesta etapa.

## Fichas das áreas principais

| Tela/finalidade e rota | Componentes / dados | Ações, formulário e validação | Backend / parte comprovada | Incompleto, desabilitado ou erro | UX, responsividade e dependência |
| --- | --- | --- | --- | --- | --- |
| Dashboard `/dashboard` — visão operacional | `DashboardEditorialView`, KPIs, clientes/contexto, radar e saúde | Criar conteúdo, atalhos, alternar contexto; sem formulário principal | Governança/social + Operations; leitura e renderização reais | Frase “A KLIC identificou” também cobre regras locais; não prova LLM. Radar vazio sem feed | Hierarquia clara, mas hero ocupa grande parte da primeira dobra; três tamanhos sem overflow global na amostra; reduzir competição hero/ações é P2 |
| Clientes `/clients` | `WorkspaceView`, CRM e situação comercial por cliente | Adicionar/editar, buscar, filtro, abrir operação; obrigatórios e licença | Governança registra clientes; contagens editoriais vêm de Operations | Um cliente DEV, zero conteúdos no recorte; sincronização CRM/produção parcial | Tabela larga exige estratégia mobile; mutações comerciais não exercidas; depende de persistência autoritativa |
| KLIC `/klic` | `AIChatView`, holograma, histórico, modos e composer | Texto, anexar, ditado, voz, produção local; enviar vazio bloqueado | `server/klic`, conversas e bridge; tela e histórico observados | Voz anunciada em controles apesar de capability TTS false; inferência bloqueada no DEV | Interface central limpa; modos numerosos em linha; holograma visual não prova inteligência. Validar teclado/touch e estados de áudio com infraestrutura habilitada |
| Biblioteca `/library` | `LibraryView`, assets/exports, modelos/marca/campanhas/linhagem | Upload, criar modelo, buscar, filtrar, ordenar, baixar | API Studios + contextos locais; 14 MP4 listados no navegador | Modelos/campanhas podem usar armazenamento diferente dos assets; não homologado round-trip de cada formato | Quantidade de players simultâneos e metadados longos merece paginação/lazy load; download real de asset existe |
| Calendário `/calendar` | `EditorialCalendarView`, Agenda/Publicados, calendário/lista | Período, filtros, novo conteúdo, detalhar/agendar; datas/status | Operations + integrações sociais e scheduler | Zero conexões; publicação externa não comprovada; rascunho local não é post publicado | Filtros compartilhados descem e têm rolagem; espaço mobile e sobreposição com balão precisam teste de todos os filtros |
| Conexões `/connected-accounts` | `ConnectedAccountsView`, provedores e contas | Conectar/selecionar, rever scopes, reconectar, remover | BFF OAuth; GET lista real vazia | Credenciais de app não são conta autorizada; DEV bloqueia mutação remota | Vazio comunica próximo passo; depende de callbacks HTTPS, app review e conta real |
| Aprovações `/approvals` | `ApprovalsView`, etapas, comentários e revisão | Filtrar, abrir conteúdo, aprovar/solicitar ajuste; escopo de cliente | Governança + Operations + contratos Nexus | Fluxo multiusuário com e-mail/portal não homologado; estado editorial não universalmente sincronizado | Não confundir botão com aprovação persistida ponta a ponta; tablet/mobile de cada drawer pendentes |
| Automações `/automations` | `AutomationBuilderView`, Minhas jornadas/Objetivos/Histórico | Criar, editar etapas, validar, salvar, duplicar, pausar; ordem e campos | localStorage; consulta de licença por cliente | **Executor automático não conectado**; UI avisa corretamente. “Pronta” significa configuração, não execução | Organização por objetivo boa; histórico limitado ao browser; depende de executor, eventos e persistência servidor |
| Analytics `/analytics` | `AnalyticsIntelligenceView`, visão/conteúdo/audiência/interações | Contas, métrica, período, filtros e navegação | BFF analytics por conexão real | Sem conexões, sem série real para homologar; configuração global true não prova dados | Vazio claro com conectar; menus nativos ainda coexistem com menu comum; gráficos mobile/teclado não totalmente testados |
| Equipe `/team` | `TeamManagementView`, assentos, usuários, convites | Buscar, convidar, papel, módulos, suspender; nome/e-mail/permissão | Governança, licenças e RBAC; leitura real 1 usuário | Entrega de convite/e-mail indisponível; teste multiusuário real pendente | Drawer grande contém muitas opções; foco, scroll e rodapé mobile precisam aceitação específica |
| Configurações `/settings` | `SettingsView`, Minha Conta/Empresa/Segurança/Logs/Consumo/Ajuda | Salvar perfil/avatar, formatos, timezone; trocar senha/sair não executados | Governança e uso Studios; leitura real | E-mail transacional false; recuperação e suporte público dependem de operação | Subabas horizontais, campos em duas colunas; menus compartilhados presentes; light mode e todos os drawers não homologados |
| Assinatura `/subscription` | `SubscriptionView`, planos/licenças/consumo | Selecionar plano, checkout, gerenciar; gate comercial | Governança/Stripe; DEV protegido | Pagamento/renovação/webhook reais não testados; não houve cobrança | Entrada pelo plano/consumo, fora da navegação principal; depende de ambiente Stripe e validação jurídica/comercial |
| Estratégia `/strategy` | `StrategyView`, briefing, oportunidades e radar | Atualizar contexto, pedir estratégia, abrir Studio | Contextos, radar/KLIC | LLM/feeds não chamados; resultados locais não são pesquisa externa | Área não está no menu principal; descoberta por modos/atalhos exige clareza; dependências de dados e IA |
| Copy `/create` | `CreationStudioView`, texto e campos editoriais | Gerar copy, revisar e salvar post; briefing obrigatório | `/api/ai/*` + callback Operations | Inferência Node bloqueada no DEV; salvar post em contexto não prova publicar | Rota secundária não exposta como Studio principal; evitar caminhos concorrentes para nova criação |

## Studios — nove ferramentas reais

Shell `StudiosWorkspace`: categoria + ferramenta ficam visíveis em desktop; abaixo de 1000 px passam a dois selects. Projetos, configurações de IA e recursos avançados ficam em “Ferramentas do Studio”. Isso reduz carga inicial, mas aumenta custo de descoberta. Identidade técnica de entitlement continua image/video; “Studios” não cria licença nova. Aliases `/studios`, `/image` e `/video` redirecionam a ferramentas canônicas.

| Ferramenta / rota | Componentes e dados | Ações / formulário / validação | Backend e parte executável | Incompleto/desabilitado/erro | UX / responsividade / dependência |
| --- | --- | --- | --- | --- | --- |
| Gerar Imagem `/studios/image/generate` | `ImageStudio`, briefing, estilo, enquadramento, referências, produção | Salvar briefing, aprimorar KLIC, gerar; 1000 caracteres, até 3 referências, botões vazios desabilitados | API imagem/recursos, jobs e biblioteca | **“Geração indisponível neste ambiente”** confirmado; não houve imagem inédita IA | Dois níveis de navegação e painel avançado reduzem ruído, mas resultado fica abaixo da dobra; depende de modelo/credencial/admissão qualificados |
| Editar Imagem `/studios/image/edit` | `LocalProductionStudio`, canvas, camadas e inspector | Texto, forma, importar, seleção, ajustar, recortar, salvar, PNG; limites do contrato local | Pillow + composição canônica + revisões/assets | Não é Photoshop/PhotoCraft completo; IA semântica e preservação de identidade não provadas | Tela local separa material/inspector/timeline; no mobile alterna painéis; PhotoCraft avançado indisponível |
| Criar Vídeo `/studios/video/create` | `VideoStudio`, briefing/cenas e capacidades | Planejar, revisar, materiais/geração; duração/provedor/budget | Agente/regras e geração de cenas condicionais | Geração generativa de cenas bloqueada; GET capability demorou além de 20 s | Deve distinguir montagem de cena generativa; falta homologação desse fluxo do início ao MP4 |
| Editar Vídeo `/studios/video/edit` | `VideoStudio`, `CanonicalVideoEditor`, timeline/contextual | Importar vídeo/áudio, cortes, posição, texto, volume, velocidade, exportar | FFmpeg timeline e biblioteca | Efeitos avançados nativos precisam FilmCraft; UI não prova cada efeito | Painéis densos, mas centralizam prévia; import/export real deve ser testado em matriz de codecs/duração |
| Motion Design `/studios/video/motion` | `LocalProductionStudio`, `LocalMonitor`, camadas, cenas, timeline, produção | Adicionar, editar, keyframes, preview, histórico, salvar, exportar, planejar/aplicar | Agentes locais + Pillow/FFmpeg; projeto fixture v2 carregado e MP4 existente decodificado | Gemini não pronto; EffectCraft ausente; sem 3D/letras no contrato local | Desktop/tablet/mobile sem overflow global na amostra; celular troca painéis, perde visão simultânea; nenhuma criação persistente feita nesta auditoria |
| Criar Anúncio `/studios/advertising/create` | Entrada publicidade em `VideoStudio`, objetivo/briefing | Preparar anúncio, editar montagem, revisar/exportar | Pipeline de composição/produção local e recursos opcionais | Criativo exportado não é campanha Meta/Google publicada; IA externa não validada | Texto deve deixar claro tipo de entrega; depende de materiais/direitos/renderer |
| Criativos para Anúncios `/studios/advertising/creatives` | Entrada advertising `ImageStudio`, peças e briefing | Materiais, formato, referências, geração/composição | API imagem/edição/editorial | Sem gerador imagem homologado nem variações automáticas; não é gestor de campanhas | Descoberta por categoria publicidade; estados vazios devem explicar bloqueio do provider |
| Composição e formatos `/studios/tools/composition` | `LocalProductionStudio` visual | Texto/forma/imagem, crop, brilho/contraste/saturação, PNG e revisão | Pillow, assets e documentos locais | Imagem composta ≠ imagem gerada por IA; animação proibida em visual | Útil sem API externa; camada e formato precisam ações discoverable; matriz detalhada no anexo funcional |
| Produção editorial/carrosséis `/studios/tools/editorial` | `ImageStudio`/DepartmentStudio, conteúdo multipágina | Planejar produção/editorial, revisar, exportar artefatos | Department + motores e assets | Contratos presentes; dependência Craft indisponível impede afirmar carrossel nativo completo | Ferramenta secundária escondida na categoria adicional; homologação multipágina futura |

No primeiro acesso a Editar Vídeo sem projeto, a interface efetivamente observada é a estrutura nativa de leitura, com aviso de motor indisponível. O editor canônico é montado para documento compatível não nativo com mediaTimeline (`VideoStudio.tsx:1180`), e pode ser aberto pelo painel Vídeo e áudio de Motion. A oferta de cortes no backend não significa acesso liberado na tela vazia. Nenhum botão desabilitado foi contornado.

### Áreas internas e modais encontrados

| Área | Dados/ações e validação | Ligação / conclusão |
| --- | --- | --- |
| Projetos e histórico do Studio | Abrir, listar, criar, salvar, revisionar e recuperar | Documentos/revisões API; existência e leitura real; não resetar projeto do usuário |
| Painel Produção | Briefing, papel do agente, contexto, seleção, proposta, aplicar/cancelar | Orquestrador valida escopo/revisão; proposta não altera projeto até aplicação |
| Gemini experimental DEV | Campo protegido, hasCredential, catálogo, modelo, aviso/quotas, habilitação | Credencial não exibida; receipt servidor e consentimento; nenhuma alteração executada |
| Configurações do projeto | Dimensão/FPS/duração/background; bounds | Backend valida <=1920 e camadas do subset; alteração não executada |
| Histórico e desfazer/refazer | Revisão persistida vs stack local | Não são a mesma coisa; restauração deve criar revisão, não apagar histórico |
| Inspector/camadas/timeline | Seleção, transformação, estilo, keyframes e cenas | Subset local 24 camadas; timeline render 32; texto por palavras, não por glyph/letra |
| Exportação e prévia | Modal MP4, player, download | Fixture existente carregou H.264 1280×720/5 s; teste de playback descrito no relatório |
| Canvas nativo Craft | Native workspace e ferramentas avançadas | Código presente, mas engine indisponível; rota/estado interno não equivale a ferramenta acessível pelo menu público |
| Balão KLIC | Abrir/fechar, histórico/modos, composer e anexos | Mesmo ecossistema chat; miniatura tem movimento, sem exigir interação física do hover |
| Spotlight | Busca de rotas/conteúdo e navegação | Índice contextual; não é busca completa do banco/arquivos externos |
| Notificações | Badge, lista e navegação | Fonte local/governança; e-mail/webhook reais não configurados |
| Seletor de perfis | Contexto pessoal/empresa e sessão | DEV único workspace reservado; troca comercial não feita |
| Convite Equipe e editor de permissões | Nome, e-mail, papel, módulos | RBAC servidor; entrega externa pendente |
| Cliente, campanha, conteúdo e aprovação | Dados/editorial/etapas/comentários | Persistência mista; não homologado round-trip multiusuário |
| Jornadas: etapa e confirmação | Trigger/condição/espera/ações; validar ordem | Configuração apenas; sem executor conectado |
| Formatos/idiomas/timezone | Select compartilhado, horários brasileiros | Configuração de perfil; padrão Brasília usa IANA America/Sao_Paulo; não confundir rótulo com agenda remota |

### Auth, públicas e áreas não principais

`LoginView` cobre `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/verify-email`: credenciais, e-mail, token, termos, complexidade e confirmação. Backend BFF tem cookie HttpOnly e scrypt; verificação/recuperação dependem de transporte de e-mail. Não encerrei sessão DEV para forçar essas telas nem criei credenciais. Evidência comercial: código e testes temporários, **não homologação autenticada real**.

`PublicComplianceView`: `/about`, `/privacy`, `/terms`, `/data-deletion`, `/support`, `/integrations`. São páginas institucionais/operacionais, não serviços de execução por si só. Contato empresarial, política de retenção e atendimento humano precisam ser assumidos pelo proprietário; texto publicado não prova processo de exclusão/compliance em produção. `ClientPortalView` em `/client-portal` usa convite/token e revisões do cliente; não abri convites reais. `AccessDeniedView`, `SubscriptionGateView` e página inicial/fallback são estados reais; URL desconhecida tende a Dashboard, não 404 específico.

Recursos futuros declarados em `futureStudioTools` são desabilitados: Variações de Criativos, Variações de imagem/vídeo e Adaptação para redes. Nenhum foi contado como implementado.

## Recomendações de UX (não implementadas)

1. P1: mostrar origem e disponibilidade de geração antes do briefing; diferenciar “planejar localmente”, “LLM”, “gerar mídia” e “exportar”.
2. P1: impedir qualquer estado vazio de ser tratado como vídeo pronto e manter erro sobre a prévia. Motion já possui componente específico; validar todos os caminhos de falha e reload.
3. P2: manter categorias compactas, mas tornar ferramenta atual e retorno visíveis; explicar diferença entre editor local e motor nativo indisponível.
4. P2: reduzir hero do Dashboard e garantir atalhos imediatos; não é bloqueio de segurança.
5. P2: padronizar menus remanescentes, foco/teclado e scroll dentro de drawers; testar editor 320 px, zoom 200%, landscape e leitor de tela.
6. P2: distinguir autosave, salvar revisão, desfazer local e recuperar; não esconder estado sujo ao navegar.
7. P2: Biblioteca com paginação/virtualização e carregamento de vídeo sob demanda; nenhuma conclusão de performance em dezenas de assets sem benchmark.

**Conclusão:** a reorganização oferece entrada mais clara nas nove ferramentas, mas mistura capacidades reais, condicionais e indisponíveis. O principal gargalo não é outra mudança estética: é disponibilidade verificável, persistência coerente e comunicação honesta do tipo de produção.
