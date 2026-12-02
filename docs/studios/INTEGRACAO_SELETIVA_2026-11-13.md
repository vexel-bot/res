# Clicko Studios — integração seletiva de 13/11/2026

## Referência e ponto de retorno

- GitHub: `vexel-bot/res`. Branch de desenvolvimento consultada: `origin/codex/evolution-and-identity`, em `dca81e92dcfbd09249298f58b9a5e09a68db4729`, de DuduSilvaai. `origin/main` estava em `8c089fb` e `origin/ai-studios-novo` em `68abe18`; ambos são ancestrais da referência. As demais branches remotas configuradas também foram verificadas.
- A referência da integração anterior era `0d0832a6178881fd114e8cb60daadc73ff633711`. Entre ela e `dca81e9` há 21 adições de pesquisa, roteiro de evolução e evidência de um ensaio Canvas. Não há mudança no frontend, no backend, em workers de produção, em dependências ou em migrações nesse intervalo. O Canvas da ÓRBITA é um ensaio independente, não um renderizador já ligado ao produto. Seu roteiro de trabalho não foi importado como funcionalidade.
- Branch local de referência, sem trocar de checkout: `backup/studios-antes-integracao-20261113`, em `30d115a`. Ela aponta para o commit base; não representa as alterações não commitadas. Nenhuma alteração local foi descartada e os arquivos importados foram copiados apenas para destinos ainda ausentes. A lista exata está em `.codex-runtime/studios-selective-2026-11-13/{workers-imported,helpers-imported,evidence-imported}.txt`.

## Complementos aplicados

| Área | Resultado |
| --- | --- |
| Processamento | 136 arquivos originais de oito diretórios novos: `identity-image`, `llm-gpu`, `local-evaluation`, `longcat-avatar`, `media-generation-local`, `speech-cpu`, `speech-gpu` e `vision-gpu`. Incluem contratos, implementações isoladas, manifests, dependências específicas e verificações. Candidatos e preflights não foram promovidos a provedores ativos. |
| Suporte | Seis scripts de preparação, verificação e execução isolada, além de cinco testes opt-in de aceitação nativa. Nenhum provisionador, downloader de pesos ou ensaio pago foi executado. |
| Referências | Duas evidências anteriores já citadas pelo catálogo editorial local: o corpus de movimento e o playbook de três storyboards. Não alteram o comportamento dos modelos. |
| API | `POST /api/v1/studios/v1/jobs` admite o contrato existente `studio.avatar-video-request.v2` com aparência e voz vinculadas separadamente. Cada versão continua sujeita a escopo de workspace, consentimento próprio e vínculo com o documento. O contrato antigo mantém suas exigências. Erros de vínculo ao criar documento agora retornam erro de validação estruturado, preservando o tratamento de conflito de marca. |
| Configuração | `.env.example` documenta workers locais em loopback, token privado, inspeção local, configuração de voz, fila isolada e manifesto/digest, todos opcionais. Orçamento de teste fica em zero no exemplo. Nenhuma credencial ou configuração real foi alterada. |
| Compatibilidade | O teste de continuidade de clipes agora usa o encoder H.264 detectado pelo Studio. O FFmpeg local oferece `libopenh264`, não `libx264`; a renderização continua sendo testada com o binário real. |

Os lockfiles são específicos dos workers. Não houve instalação de bibliotecas globais, alterações em `package.json`, migração de banco, substituição de provedor ou mudança no contrato comercial de consumo.

## Capacidades encontradas e preservadas

- **Imagem:** geração/edição com Gemini e referências, revisão e preservação de originais; backend de aparência Qwen Image Edit 2511. O worker de aparência estava ausente e agora está disponível como código, não como runtime qualificado.
- **Vídeo:** geração/edição com adaptadores existentes para Gemini/Veo e Runway, além de catálogo/execução OpenRouter sob conexão habilitada. Montagem, timeline e exportação local por FFmpeg, além de FilmCraft quando o motor está disponível. AnimateDiff Lightning é um candidato local, não uma alternativa ativada.
- **Motion Design:** planejador local, Gemini experimental e direção editorial com Anthropic/Claude Opus, incluindo rascunho, revisão, retomada e composição nativa EffectCraft. Os modelos de IA e os parâmetros de credenciais permanecem os configurados localmente; não foi promovido nenhum modelo a padrão.
- **Anúncios e áudio:** kits de materiais, copy, máscaras/efeitos, narração e voz vinculada ao projeto. Identificados Kokoro, OpenVoice, Chatterbox e LongCat-Video-Avatar; os candidatos de pesquisa em GPU continuam isolados. Não foi adicionado um fluxo de legendagem automática que não estivesse implementado.
- **Rotas já conectadas e preservadas:** `/studios/v1/materials/*`, `/studios/v1/copy/*`, `/studios/v1/projects/{id}/narration` e `/avatar`, `/studios/v1/video/openrouter-models`, tarefas de mídia OpenRouter por documento e `/studios/v1/craft/*`. A interface existente não precisou ser substituída; os links de projetos, os modos e as ferramentas locais foram mantidos.

## Limites da validação

- Tipagem e build de produção aprovados. Suite Node: 297 testes aprovados.
- Backend: 96 testes aprovados, 10 pulados. Cobertura inclui isolamento, referências de aparência/voz, revisão de imagem com transporte controlado, contratos de provedores e renderização/validação de MP4 real.
- Workers: 31 testes aprovados, 5 pulados e 21 subtestes aprovados. A equivalência do carregador AnimateDiff não foi executada: o ambiente não tem PyTorch, Diffusers nem Transformers. Os cinco ensaios de aceitação nativa são opt-in e não foram executados.
- Navegador DEV isolado: 7 de 8 testes passaram na primeira execução, incluindo edição de imagem e Motion, persistência de projetos e reprodução de MP4. O teste de redimensionamento partia de uma largura variável durante o retorno do modo foco; após fixar o ponto inicial via teclado, passou na repetição.
- Prévia principal pronta, com HTTP 200 nas seis entradas verificadas: Gerar/Editar Imagem, Gerar/Editar Vídeo, Motion Design e Criar Anúncio.

A edição, persistência e renderização locais podem ser testadas sem inferência. Geração externa, clonagem, aparência generativa e avatar real exigem credencial autorizada, orçamento quando aplicável, consentimento, pesos fixados, runtime qualificado (incluindo CUDA em perfis específicos) e execução opt-in. Testes de contrato e respostas de teste não equivalem a saída real do modelo. Esta etapa não modificou o Dashboard, a KLIC, a Biblioteca, a autenticação, os planos nem o design. Não houve merge, commit, push ou publicação.
