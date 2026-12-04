# Acervo técnico e recuperação

A montagem atual usa FFmpeg no worker de mídia. Projetos legados conservam seus manifests, materiais e exportações no armazenamento da Clicko. Abra o projeto em **Estúdios → Vídeo → Criar vídeo** e consulte **Vídeos e materiais**. O acesso usa o mesmo escopo de cliente do projeto original. O código da leitura fica em `backend/app/routers/studio_archive.py`.

## Fontes e bancadas

Use a revisão `dea718f70a618b68d3c69b7d7ac25aa00773d3af` em um checkout separado para recuperar o ambiente anterior à limpeza.

| Item | Destino e recuperação |
|---|---|
| PhotoCraft, FilmCraft e EffectCraft | As árvores vendorizadas em `third_party/craft` foram retiradas da árvore atual. A revisão de recuperação mantém a árvore Git `8502cf3a5e821de449f065fbc08243b3d26d580e`. Origem, licenças e revisões ficam em `workers/craft/sources.lock.json`. Os Dockerfiles e os adaptadores continuam disponíveis para restauração na bancada. O worker padrão dispensa as fontes e executáveis nativos. |
| REA Video | A instalação saiu da imagem de mídia. O lock de bancada permanece em `backend/requirements-rea-video.txt`. O procedimento local está em [Referência de movimento](../craft-motion-reference.md). A análise de cenas e palavras do Estúdio usa PySceneDetect e faster-whisper. |
| HeyGem e candidatos de avatar | HeyGem foi retirado do runtime local. LongCat conserva [manifesto e instruções](../../../workers/longcat-avatar/README.md) para reprodução em host dedicado. O formato e o download de projetos já salvos continuam no acervo. |
| Voz experimental | Kokoro, OpenVoice e Chatterbox têm receitas e contratos ainda usados em preflights e benchmarks. Consulte [receitas de voz CPU](../../../workers/speech-cpu/) e [receitas de voz GPU](../../../workers/speech-gpu/). Construa o candidato específico em bancada e instale os pesos da revisão documentada. |
| Imagem experimental | O [candidato de identidade](../../../workers/identity-image/README.md) mantém manifesto, lock e instrução de construção. A imagem web e o worker de montagem dispensam esses modelos. |
| `ai-studios-novo` | O demonstrador independente foi retirado da árvore atual. A escultura da KLIC usa código adaptado em `src/klic/face`. A árvore `48a3c4d151649caf468449c5010f82e0b91ccaf4` coincide com a branch [de origem](https://github.com/vexel-bot/res/tree/68abe189c3cbd360b82044667d1f9dc95d99c006/ai-studios-novo). Consulte [a auditoria da adaptação](../../klic/LOCAL_REFERENCE_AUDIT_2026-10-20.md). |

Para inspecionar sem alterar o checkout, use `git show <revisão>:<caminho>`. Para montar uma bancada completa, abra a revisão de recuperação em um checkout separado e siga o README do candidato escolhido. O acesso ao código e aos hashes é independente dos arquivos de projeto no armazenamento.

## Documentação e acesso

O guia operacional e os registros históricos selecionados ficam em `docs/`. Somente os arquivos estáticos destinados à aplicação ficam em `public/`. Os quatro relatórios internos retirados da árvore atual foram conservados no acervo local restrito, com manifesto SHA-256. A retirada da versão atual preserva o histórico Git. Se houver necessidade de remover uma publicação antiga ou uma cópia em cache, trate isso como uma operação separada de infraestrutura.
