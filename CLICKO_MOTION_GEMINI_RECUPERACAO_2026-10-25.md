# Motion Gemini — recuperação técnica e prova offline · 25/10/2026

## Resultado e limite desta entrega

**Preparação técnica concluída; inferência Gemini ainda não homologada.** O novo
contrato declarativo foi integrado ao fluxo existente de planejamento, revisão,
aplicação e renderização. Uma fixture explicitamente identificada gerou um MP4
real e reproduzível. Isso comprova o pipeline local, não a capacidade do Gemini
de fornecer uma direção válida. Não houve nova inferência, push ou deploy.

## 1. Diagnóstico das três tentativas anteriores

O histórico durável foi consultado sem reenviar requisições. Continuam existindo
exatamente três jobs reais `google.motion-gemini`, todos com falha:

| Tentativa | Job | Resultado | Tempo observado | Cenas aplicadas |
|---|---|---|---:|---:|
| Teste mínimo, 128 tokens | `af6b7253-1c4b-4fa5-9777-b7ac890f78be` | HTTP 503 | 4,9 s | 0 |
| Planejamento completo de 15 s | `e788f320-545e-4e0c-8c69-0a4629c7e7b9` | HTTP 400 | 136,6 s | 0 |
| Tentativa extra autorizada | `87744ea1-989f-4fb6-8db0-5f25f51b84a7` | HTTP 503 | 1,5 s | 0 |

**503:** indisponibilidade reportada pelo provedor nessas requisições; não prova
erro de chave, formato, quota ou uma queda global. **400:** rejeição da requisição;
o corpo original foi descartado, portanto não é possível provar retrospectivamente
qual parâmetro foi rejeitado. Schema amplo, estruturas de comandos abertas e
restrições combinatórias são hipóteses de compatibilidade, não causa confirmada.
A documentação oficial distingue esses erros e admite rejeições por complexidade
de schema: [erros](https://ai.google.dev/gemini-api/docs/api-errors),
[structured output](https://ai.google.dev/gemini-api/docs/structured-output).

O transporte anterior exigia que o modelo devolvesse simultaneamente direção,
composição, comandos e propriedades executáveis do editor. O ajuste anterior
de grammar/`thinkingLevel: LOW` foi seguido por 503: não houve resposta válida
que comprovasse a correção do 400. Não houve 401/403/429, mas sua ausência tampouco
comprova elegibilidade completa de inferência. `models.list` não equivale a gerar.
Tokens usados nas falhas continuam desconhecidos, não contabilizados como zero.

O projeto B `ea4a16ec-0e90-431b-a083-8ecc75625668` permanece em revisão 1, vazio,
sem renderização. O preto vinha do fundo padrão `#000000` com zero camadas, não
de um MP4 mal decodificado. Os 12 s eram a duração inicial do documento vazio.
O projeto A e a exportação anterior não foram modificados.

## 2. Correções implementadas, sem reconstrução da arquitetura

- `MotionCreativePlanV1`: conceito; duração; identidade (fundo, texto, cor primária
  e destaque); cenas com título, duração, textos, gráfico e enums de movimento/
  transição. Tipografia é a fonte system já suportada. Campos extras proibidos;
  duração inteira coerente com a soma das cenas; limites locais obrigatórios.
- `motion_plan_compiler.py`: compilador determinístico, sem rede, inferência ou
  persistência própria. Produz somente operações locais permitidas, com geometria,
  camadas e keyframes definidos pela Clicko. Nenhum comando do modelo é executado.
- Título e apoio viram texto editável; gráfico vira forma nativa; `fade/rise/slide`
  viram keyframes de opacidade/X/Y; `cut/fade` usam os recursos 2D existentes.
  Texto é ajustado/validado pelo rasterizador real. Contraste mínimo texto/fundo
  é verificado. Sem URLs de mídia, scripts, shell, fontes externas ou assets inventados.
- Mantidos `AgentOutput` local, validação completa de documento, autorização,
  seleção/locks, revisão otimista, idempotência, aplicação revisada, versões,
  persistência e FFmpeg. O compilador só aceita projeto Motion vazio, evitando
  sobrescrever conteúdo existente. Projetos anteriores continuam editáveis.
- Primeiro retorno experimental limitado a uma cena curta (máximo 8 s; proposta
  de 5 s). O contrato suporta expansão posterior até 6 cenas/24 camadas/120 s,
  mas não se declara essa complexidade homologada.
- Nova requisição remota recebe apenas briefing, identidade resumida, dimensão e
  schema criativo, sem documento completo nem schema de comandos/camadas.
  Grammar simplificada; schema completo no prompt e validação Pydantic no servidor.
  `application/json`, até 2.400 tokens de saída e timeout HTTP de 60 s por operação
  de rede; o job continua com limite registrado de 180 s. Não é promessa de SLA.
- Mantidos REST `generateContent`, endpoint e modelo selecionados. Não foram
  adicionados temperatura/topP/topK, ferramentas, mídia, SDK ou retries automáticos.
  Timeouts, falhas de transporte e HTTP são distinguidos por códigos seguros.
  Diagnóstico 400 limitado a categorias fixas e leitura máxima de 16 KiB, sem
  registrar/devolver corpo, credencial ou resposta sensível.
- Consentimento transitório explícito por nova inferência, inclusive probe,
  sem persistir a autorização no navegador. O diagnóstico fica separado e avisa
  que consome outra chamada. Essa confirmação **não substitui** a admissão financeira
  do servidor. A recuperação de pedidos Gemini incertos usa somente GET e busca
  a chave idempotente original; não repete POST. O rascunho retém pedido/chave,
  mas remove o consentimento. É possível encerrar a recuperação local sem apagar
  a tarefa no servidor. Repetição idempotente na API continua protegida contra reinferência.

KLIC, agentes especializados, planejador determinístico A, chaves/modelos,
dados existentes, histórico, modo DEV e controles financeiros foram preservados.
Desativar a flag experimental ou escolher A restaura o caminho anterior sem
apagar documentos. Não houve migração destrutiva, reset, atualização de dependências,
ativação de faturamento ou ampliação de quota/autorização operacional.

## 3. Prova offline reproduzível

Fixture pública: `backend/tests/fixtures/motion_direction_5s.json`. O conceito e o
projeto dizem expressamente **FIXTURE OFFLINE — não é resposta real do Gemini**.
Testes de protocolo usam `httpx.MockTransport`, banco e credencial fictícios;
nenhuma chamada atinge o provedor.

Validado: serialização do novo pedido; schema/rejeição de campos executáveis;
conversão determinística; duração; textos; formas; keyframes; limites; contraste;
revisão/aplicação; edição posterior; snapshots; preservação do MP4 antigo; render
real e decodificação por FFmpeg. Foram testadas composições 320×320, 1280×720,
720×1280 e 1920×1080. Isso é teste de geometria/renderização, não homologação
visual de todos os dispositivos.

Além do banco temporário, foi criado um projeto QA isolado no perfil DEV real:

| Evidência | Resultado |
|---|---|
| Projeto | `77fac9e9-f1a3-4aad-bdaf-5725577e9048` · FIXTURE OFFLINE · Recuperação Motion · 5 s |
| Revisão | 2, persistida pelo endpoint local de comandos |
| Cena / camadas / keyframes | 1 / 4 / 24 |
| Job FFmpeg | `205fe0cc-7168-4f2d-af73-07bac0936895` · succeeded |
| Asset | `ade0caee-e230-4b0b-9d05-b4c1fd32d8d1` |
| MP4 | 5 s · H.264 · 1280×720 · 24 fps · 157.664 bytes |
| Decodificação completa | Aprovada; 120 quadros; todos com conteúdo não preto |
| Amostragem reduzida a 64×36 | 14 quadros distintos; movimento confirmado |
| Reprodução no navegador | readyState 4; 1280×720; duração 5; currentTime chegou a 5; ended true; nenhum erro |
| Jobs Gemini antes/depois | 3 / 3; nenhuma inferência nova |

Arquivo privado: `.codex-runtime/OFFLINE-FIXTURE-Motion-5s.mp4`.
SHA-256: `c984f32ae87e7a60655208258e81033b1c39be78213a37ff39e4f7613b083f02`.
Recibo técnico: `.codex-runtime/motion-recovery-evidence.json`. Ambos fora do Git.

Prévia local do projeto QA:
[abrir fixture no Motion](http://127.0.0.1:3018/studios/video/motion?document=77fac9e9-f1a3-4aad-bdaf-5725577e9048).
Os textos/elementos podem ser editados; trata-se de prova técnica simples, não
avaliação artística do modelo nem vídeo criado pelo Gemini.

## 4. Interface e estados

Implementados os sete estados: projeto vazio; planejamento em andamento; falha;
plano pronto para revisão; conteúdo criado; renderização em andamento; vídeo
concluído. A indicação é vinculada ao documento e revisão atuais; exportação
antiga ou rascunho alterado não pode aparecer como vídeo concluído atual.
Tarefas e jobs são recuperados por consultas de leitura, sem novo planejamento.

No projeto B real, a conferência visual mostrou diretamente na área de prévia:

> Geração não concluída. Nenhuma cena foi criada.

Sem canvas preto nessa condição. Reprodução, scrub e exportação desabilitados
sem conteúdo renderizável. Salvamento, recuperação, edição manual e histórico
continuam disponíveis (Salvar só habilita quando há alterações, como antes).
Com a fixture exportada, a interface recuperou “Vídeo concluído”, abriu o MP4 e
permitiu reprodução real até o final. Estados intermediários também têm testes
unitários/SSR; não foram fabricadas tarefas falsas no perfil real para simulá-los.
Os novos avisos usam os tokens e tipografia existentes, sem refazer o layout.

Capturas privadas: `.codex-runtime/motion-recovery-failed-preview.jpg` e
`.codex-runtime/motion-recovery-offline-playback.jpg`.

## 5. Verificações de regressão

```powershell
$env:PYTHONPATH='backend'
.venv\Scripts\python.exe -m pytest -o addopts='' backend/tests/test_motion_gemini_experimental.py backend/tests/test_motion_plan_compiler.py backend/tests/test_studio_llm_connections.py backend/tests/test_local_agents.py backend/tests/test_local_agent_stage2.py -q
npm test
npm run lint
npm run build
```

Resultado final: **96 testes Python aprovados**, sem skips nessa seleção;
**280 testes Node/SSR/Vite aprovados** (278 + 2). Tipagem TypeScript, build,
Ruff dos arquivos Python pertinentes e `git diff --check` aprovados. Os 7 avisos
Python são preexistentes (Starlette, campos `copy` Pydantic e Pillow), sem falhas.
São verificações direcionadas; não equivalem a aprovação global da plataforma.
Logs privados: `.codex-runtime/motion-recovery-{python,node,types,build}.log`.

## 6. Estado atual e próxima chamada proposta — NÃO executada

| Item | Proposta / condição |
|---|---|
| Modelo | `gemini-3.8-flash`, seleção já existente; nenhuma troca autorizada/realizada |
| Projeto Google | Default Gemini Project, informado pelo usuário e conferido anteriormente |
| Modalidade | Nível gratuito observado em 25/10; faturamento não ativado naquela conferência |
| Quota observada | 5 RPM / 250 mil tokens de entrada por minuto / 20 RPD; não é saldo disponível atual |
| Situação operacional | Recibo privado expirado; GET atual: `inferenceReady: false`, `motion_gemini_free_tier_unverified` |
| Quota restante agora | Não verificável por `models.list`; precisa de nova conferência autenticada |
| Limite local | As três autorizações anteriores foram consumidas; não foi ampliado nesta recuperação |
| Quantidade | **Uma única chamada criativa**, sem probe prévio e sem retry/fallback automático |
| Saída | JSON declarativo; 1 cena; 5 s; texto curto, forma simples, movimento rise, transição fade |
| Parâmetros | `responseMimeType: application/json`, schema pequeno, `maxOutputTokens: 2400`, `thinkingLevel: LOW` |
| Transporte | REST v1beta `generateContent`; chave somente no header protegido do backend; timeout HTTP 60 s |
| Orçamento | R$ 0; só admitir com comprovação atual da elegibilidade gratuita e quota local disponível |
| Autorização | Nova autorização humana explícita para essa única chamada, além da verificação operacional válida |

Briefing recomendado: “Crie uma única cena de Motion Design de 5 segundos sobre
inteligência artificial nas empresas. Título curto em português, apoio curto,
fundo preto, texto branco, detalhe coral e círculo azul #6EB8F5; entrada suave
rise e fade. Retorne apenas a direção criativa no schema solicitado.”

Não se presumiu saldo a partir dos limites exibidos. O intervalo de 28 dias do
painel anterior mostrava picos, não consumo instantâneo. As quotas são do projeto
e podem mudar: [documentação oficial](https://ai.google.dev/gemini-api/docs/rate-limits).
O teto local deve ter espaço para uma tentativa explicitamente autorizada ou
aguardar sua janela; não deve ser burlado, reiniciado ou aumentado silenciosamente.
Nenhuma nova chave, modelo pago, projeto Google ou faturamento pode ser ativado
para contornar os bloqueios.

## 7. Critérios para homologar o primeiro Motion Gemini

1. Autorização específica e verificação gratuita/quota válidas, mantendo R$ 0.
2. Uma resposta **real** do modelo, com direção válida de uma cena/5 s, sem rejeição
   ou truncamento. Registrar apenas diagnóstico e uso seguro, não credenciais.
3. Compilação e validação completas, revisão e aplicação pelo fluxo existente.
4. Cena, textos, formas e keyframes efetivamente salvos e editáveis, com histórico.
5. Job FFmpeg concluído com MP4 da revisão correta, não arquivo A/fixture anterior.
6. Reprodução e inspeção desse MP4: duração, conteúdo visível, movimento, ausência
   de erros de decodificação e fidelidade ao plano retornado.

Até completar todos esses critérios, a integração permanece **experimental e
tecnicamente preparada**, não homologada. O bloqueio restante é a nova rodada
real autorizada e admitida, não a existência de um canvas preto ou a incapacidade
do pipeline local de criar/renderizar um plano válido.

## Arquivos principais

- Contratos: `backend/app/domain/studios/{motion_gemini,agents}.py`.
- Compilação: `backend/app/services/studios/motion_plan_compiler.py`.
- Integração/preservação: `backend/app/services/studios/{agent_orchestrator,motion_gemini}.py`.
- Transporte seguro: `backend/app/providers/studios/universal_llm.py`.
- Interface: `LocalProductionStudio.tsx`, `MotionProductionStatus.tsx`,
  `motionProductionState.ts`, `MotionGeminiSettings.tsx`, `motionGeminiModel.ts`
  e `local-production.css`, dentro de `src/studios/local/`; `localApi.ts` inclui
  a chave pública da tarefa para a recuperação somente de leitura.
- Testes: `test_motion_plan_compiler.py`, `test_motion_gemini_experimental.py`,
  fixture JSON, `motionProductionState.test.tsx`, `motionGemini.test.ts`.
- README, changelog e relatórios históricos apontam para esta recuperação.

Sem push, deploy ou commit nesta etapa. Arquivos pessoais não relacionados,
credenciais e dados DEV não foram incluídos nem removidos.
