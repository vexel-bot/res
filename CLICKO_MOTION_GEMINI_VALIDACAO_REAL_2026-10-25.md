# Motion Gemini — validação real em 25/10/2026

Nota histórica: este documento registra o diagnóstico anterior à implementação
da recuperação. A correção posterior de contrato, compilador e prévia, com prova
offline e sem nova inferência, está no
[relatório de recuperação](CLICKO_MOTION_GEMINI_RECUPERACAO_2026-10-25.md).

## Resultado atual

**Não foi produzido um vídeo Gemini.** A credencial foi cadastrada pelo usuário,
o catálogo oficial respondeu e `gemini-3.8-flash` foi selecionado. O usuário
confirmou a vinculação ao Default Gemini Project. O Google AI Studio mostrou
Nível gratuito, opção de configurar faturamento ainda não ativada e quotas de
5 RPM, 250 mil tokens de entrada/minuto e 20 RPD para esse modelo.

Esses dados não significam gratuidade ilimitada ou disponibilidade garantida.
O recibo operacional ficou somente no diretório DEV privado, vinculado à
credencial cifrada, ao usuário, workspace e modelo. Autorização inicial limitada
a duas chamadas; o usuário autorizou depois **uma única chamada extra gratuita**.
O limite diário local foi ampliado de dois para três, preservando as tentativas
anteriores, inclusive falhas. Nenhuma chave ou recibo integra este relatório.

## Por que a prévia está totalmente preta

Conferência posterior, somente de leitura, no projeto
`ea4a16ec-0e90-431b-a083-8ecc75625668`:

| Evidência no estado salvo | Resultado |
|---|---|
| Revisão / versão | 1 / 1, sem aplicação de plano |
| Fundo da página | `#000000` |
| Cenas | 0 |
| Camadas visuais | 0 |
| Trilhas de mídia | 0 |
| Timeline inicial | 288 frames a 24 fps = 12 segundos |
| Tarefas do projeto | Somente três `agent_plan`, todas com falha |
| Tarefas de renderização | 0 |
| Exportações vinculadas / MP4 gerado | 0 |

O endpoint local de prévia respondeu com uma imagem de 1280 × 720. A inspeção
dos 921.600 pixels encontrou **zero pixels diferentes de preto**, com opacidade
integral. Isso é coerente com o documento vazio, não evidência de um MP4 com
brilho incorreto, vídeo oculto ou falha de decodificação.

A causa visual é determinística: `studio_agents.create_project` inicia o
projeto com fundo preto e `layers: []`; `LocalMonitor` preenche o canvas com
esse fundo e desenha as camadas existentes. Como nenhuma foi criada, só existe
o fundo. O renderizador Python faz o mesmo na prévia de diagnóstico.

Os 12 segundos exibidos são o valor inicial do editor, **não o vídeo de 15
segundos solicitado**. O planejamento que deveria alterar essa duração e criar
o conteúdo nunca foi concluído/aplicado. “Salvo · v1” confirma apenas que o
projeto vazio está salvo; não confirma que uma geração terminou.

Neste fluxo, Gemini produz um plano textual/JSON, não o arquivo de vídeo. Só
após um plano válido e sua aplicação a Clicko criaria cenas/camadas e executaria
FFmpeg para exportar MP4. A falha ocorreu antes dessas etapas. Não há evidência
de falha do FFmpeg neste teste: ele não foi chamado para este projeto.

## Execuções reais

| Chamada | Resultado | Tempo observado | Plano aplicado |
|---|---|---:|---|
| Teste mínimo inicial | HTTP 503 | 4,9 s | Não |
| Planejamento de 15 s | HTTP 400 | 136,6 s | Não |
| Única tentativa extra, após ajuste | HTTP 503 | 1,5 s | Não |

O corpo do HTTP 400 original não foi preservado, por proteção de dados. Portanto,
a causa exata não foi determinada. HTTP 400 pode indicar parâmetros/formato
inválidos ou uma pré-condição não atendida; somente o status não distingue essas
possibilidades. Complexidade de schema é uma hipótese de
compatibilidade fundamentada na documentação, não um diagnóstico comprovado.
O painel de status do Google mostrava Free Tier operacional; isso não contradiz
uma falha de disponibilidade nesta requisição/modelo. Não houve nova tentativa
automática nem troca de modelo/provedor.

Os HTTP 503 confirmam indisponibilidade reportada pelo serviço para aquelas
requisições. Não identificam, isoladamente, o motivo interno (por exemplo,
capacidade, sobrecarga ou outra falha temporária). Não houve 401/403/429 nas três
respostas, mas sua ausência não comprova que todas as permissões e quotas de
inferência estejam homologadas. O sucesso de `models.list` prova acesso ao
catálogo, não uma geração bem-sucedida.

Projeto separado: **Gemini · IA nas empresas · 25-10**, revisão 1, ainda vazio.
Nenhuma cena, camada, renderização ou exportação Gemini foi produzida. O projeto
A e sua exportação anterior foram preservados. Não se substituiu a falha por
template determinístico nem se alegou que Gemini textual gera MP4 diretamente.

## Ajustes realizados

- `backend/app/providers/studios/universal_llm.py`: grammar de saída mantém
  tipos, propriedades, enums e referências, removendo limites numéricos e de
  arrays somente do compilador remoto. O schema completo continua no prompt e
  a validação Pydantic, de permissões e renderer continua obrigatória antes de
  qualquer aplicação. Os limites locais de tokens/resposta/camadas não mudam.
- A instrução experimental reconhece todos os campos de `outputSchema`, incluindo
  direção criativa. Gemini 3.8 Flash recebe `thinkingLevel: LOW`, suportado pelo
  modelo; não é desligamento do raciocínio e não altera a KLIC conversacional.
- Erros 400 podem ser classificados em categorias fixas de schema/raciocínio a
  partir de até 16 KiB, sem devolver ou registrar mensagens brutas, headers,
  credenciais ou conteúdo refletido pelo provedor. O HTTP 503 recebeu explicação
  no frontend. Não há replay ou retry interno.
- `backend/tests/test_motion_gemini_experimental.py`,
  `src/studios/local/motionGeminiModel.ts` e `motionGemini.test.ts`: contratos de
  serialização, preservação da validação completa, diagnóstico limitado e sem
  vazamento/repetição, além das mensagens do painel.

A tentativa extra retornou 503 antes de fornecer um plano. Logo, os ajustes
passaram nos contratos locais, mas **não foram homologados por um planejamento
real bem-sucedido** e não se afirma que resolveram a rejeição anterior.

## Problema de experiência identificado na Clicko

A interface continua apresentando um canvas preto, a duração padrão, controles
de reprodução e o status de salvamento de um projeto vazio. A falha do agente
fica no painel Produção, em vez de ser claramente explicada sobre a própria
prévia. Isso pode dar a impressão de que um vídeo preto foi gerado. É uma falha
de comunicação de estado da interface, além das falhas das chamadas externas.

O botão de exportação não depende da quantidade de conteúdo no frontend; porém,
o backend exige conteúdo para admitir/renderizar a timeline (`timeline_empty`).
Não se conclui que existe uma exportação preta: o histórico deste projeto
confirma que não houve exportação nem job de renderização.

Recomendações, **não implementadas nesta auditoria de diagnóstico**:

1. Mostrar sobre a prévia “Geração falhou — nenhum conteúdo criado”, distinguindo
   projeto vazio, planejamento, plano revisável, renderização e vídeo concluído.
2. Adequar reprodução/exportação ao conteúdo efetivamente presente, sem tratar
   salvamento do documento como sucesso da geração.
3. Antes de qualquer nova tentativa autorizada, confirmar novamente plano/quota
   e disponibilidade, obter um retorno mínimo válido e, se houver novo HTTP 400,
   identificar a categoria/parametrização por diagnóstico seguro. Não repetir
   400 sem mudança fundamentada, nem aumentar permissões/faturamento para testar.
4. Só declarar sucesso depois de plano aplicado, camadas/cenas presentes,
   renderização concluída e MP4 reproduzido e inspecionado.

## Verificações

- 49 testes Python: 29 experimentais + 20 de conexões/transporte universal.
- 273 testes Node/SSR/Vite: 271 + 2.
- Tipagem TypeScript, build, Ruff dos arquivos Python alterados e whitespace:
  aprovados. Os testes automatizados usam credenciais/transporte fictícios;
  as três chamadas reais acima são separadas e não são testes simulados.
- Prontidão do servidor e histórico durável conferidos. Perfil DEV e credencial
  cifrada preservados, sem reset dos dados.

O provedor não retornou métricas de uso nas falhas: tokens **desconhecidos**,
não declarados como zero. Não houve ativação de faturamento ou serviço pago;
as chamadas foram admitidas somente após a conferência do Free Tier. Os logs
detalhados do Google exigiam faturamento e não foram habilitados.

Não houve imagem/vídeo remoto, credencial KLIC, alteração de clientes, deploy,
commit ou push nesta correção. Os limites financeiros permanecem ativos.
Uma nova chamada, além das três consumidas, depende de nova autorização e de
verificação operacional ainda válida; não foi agendada nem disparada.
Nesta conferência posterior não houve nova inferência, edição do projeto,
renderização, mudança de chave ou implementação de correções de interface.

## Referências técnicas

- [Schema e limitações de complexidade](https://ai.google.dev/gemini-api/docs/structured-output).
- [Thinking no GenerateContent e configuração low](https://ai.google.dev/gemini-api/docs/generate-content/thinking).
- [Faturamento e modalidade gratuita](https://ai.google.dev/gemini-api/docs/billing).
- [Quotas por projeto](https://ai.google.dev/gemini-api/docs/rate-limits).
- [Significado dos erros HTTP](https://ai.google.dev/gemini-api/docs/api-errors).
- [Limites da validação por catálogo e troubleshooting](https://ai.google.dev/gemini-api/docs/troubleshooting).

Essas páginas documentam o protocolo; a conferência do plano da conta ocorreu
na interface autenticada, não foi inferida da listagem de modelos.
