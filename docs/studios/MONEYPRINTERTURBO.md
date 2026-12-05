# Montagem de vídeo da Clicko

Na Clicko, abra **Studios → Vídeo → Criar Vídeo** e salve o briefing. Baixe o briefing para o Claude. Ele pode decidir o ritmo, escrever o roteiro, escolher materiais e criar cenas à parte. Envie os clipes prontos e a mixagem final à Clicko, passe os IDs ao Claude e cole o plano devolvido na tela do projeto. O pedido também pode ser enviado pela API autenticada do Studio.

O plano tem formato de tela, uma lista de clipes em ordem e o ID opcional da mixagem. Em cada clipe, `startFrame` é o início no material original e `durationFrames` é o tempo que ele ocupa no filme. Os quadros usam a base de 30 por segundo. A opção `contain` preserva todo o enquadramento e acrescenta barras quando necessário. `cover` preenche a tela pelo centro. Efeitos, transições, tipografia e legendas autorais podem vir incorporados aos clipes. A mixagem deve corresponder à duração do corte. O áudio original dos clipes deve entrar nessa mixagem quando fizer parte da edição.

Projetos antigos aparecem para consulta. O download usa o mesmo armazenamento e as permissões da Clicko. O arquivo histórico dos projetos de imagem está em **Ferramentas adicionais → Projetos anteriores de imagem**.

## Executar

- **Local.** Inicie a Clicko pelo perfil local com FFmpeg e ffprobe disponíveis. O motor usa o codificador libx264.
- **Publicação.** Construa `workers/media-cpu/Dockerfile`. Valide o novo worker e a API na fila `studio.media.cpu` em homologação antes de promover o par. A configuração existente `STUDIO_MONEYPRINTERTURBO_WORKER_ENABLED` continua controlando a admissão com filas isoladas. O endpoint autenticado `/api/v1/studios/v1/video/assembly-capability` informa a disponibilidade. Confirme `engine: ffmpeg.assembly-v1` no primeiro job concluído após cada troca de ambiente.
- **Verificação.** Execute `python -m pytest backend/tests/test_video_assembly.py` com `PYTHONPATH=backend`. O teste cobre corte, áudio, reenvio, download, cancelamento de processo e isolamento entre clientes.

O endpoint `POST /api/v1/studios/v1/video/documents/{documentId}/assemblies` recebe `expectedRevision`, `assembly` e o cabeçalho `Idempotency-Key`. A Clicko guarda o plano e os checksums dos materiais. O worker prepara cada cena a 30 fps, concatena as cenas por cópia de fluxo e aplica a mixagem. O resultado registra o motor e os tempos de preparo, concatenação e aplicação da faixa. O identificador persistido `moneyprinterturbo` continua identificando o contrato de montagem nos projetos e jobs existentes.

O worker deixou de provisionar o ZIP do MoneyPrinterTurbo, o pacote `khatt` e o ambiente Python associado. Para suspender novas montagens durante uma intervenção em produção, desabilite a admissão e preserve os arquivos do acervo. Um retorno à imagem antiga exige validar a cadeia de dependências dela.

## Entrada e recuperação de materiais

- **Envio pelo Estúdio.** Selecione MP4, MOV ou WebM para imagem em movimento, ou WAV, MP3, FLAC ou M4A para áudio. A Clicko verifica o conteúdo, informa falhas por arquivo e continua o lote. Arquivos HEVC e outros codecs dependem do suporte da instalação de FFmpeg.
- **Envio pela API.** `POST /studios/v1/video/documents/{documentId}/assembly-materials/attach` recebe um arquivo, título e `Idempotency-Key`. O retorno contém o ativo e a revisão atual do documento. Repita a mesma chave e o mesmo arquivo após uma falha de rede. A chave também permite reconciliar um objeto gravado antes da interrupção do vínculo. O endpoint anterior permanece disponível para integrações que fazem o vínculo separadamente.
- **Duração e tela.** A diferença de duração de áudio aceita na prévia e na montagem é de até 100 ms. O erro informa a diferença medida. A proporção do projeto preenche o briefing de direção. O plano importado determina a proporção final.
- **Implantação.** Aplique a migração `0029_timeline_delivery_lookup` para criar o índice sobre o identificador gravado nas exportações atuais e antigas. A checagem dos bytes de cada fonte continua antes do processamento.

## Análise de material antes do corte

Em **Direção audiovisual**, selecione o clipe ou áudio do projeto e clique em **Analisar material**. O relatório guarda mudanças de cena, palavras e pausas candidatas com tempos no arquivo de origem. Abra o relatório para corrigir uma palavra ou ouvir a região de uma pausa com contexto. Uma correção cria outra revisão e mantém os tempos e a revisão anterior.

Ao pedir a decupagem, o Claude recebe os resumos das análises compatíveis com os materiais do projeto. Pode ler até 30 s por chamada ou conferir quadros. O histórico registra o intervalo e a revisão usados. Uma pausa é candidata quando o detector acústico e a transcrição concordam. O Claude decide a montagem.

- **Worker.** Construa o worker Linux amd64 a partir de `workers/media-cpu/Dockerfile`. A instalação de PySceneDetect e faster-whisper usa um ambiente Python separado e wheels com hashes. Configure `STUDIO_EDIT_ANALYSIS_WORKER_ENABLED=true` na API após o worker atualizado estar na fila `studio.media.cpu`.
- **Modelo.** Monte um diretório local de modelo CTranslate2 somente para leitura e configure `CLICKO_EDIT_ANALYSIS_MODEL` no worker. O ensaio usou faster-whisper-small, revisão `536b0662742c02347bc0e980a01041f333bce120`, com SHA-256 do `model.bin` igual a `3e305921506d8872816023e4c273e75d2419fb89b24da97b4fe7bce14170d671`. O worker não baixa pesos durante a análise. Estado de modelo ausente fica visível no relatório. [Modelo de referência](https://huggingface.co/Systran/faster-whisper-small/tree/536b0662742c02347bc0e980a01041f333bce120).
- **Desenvolvimento.** Instale `backend/requirements-edit-analysis.txt` em um ambiente Python 3.11 separado e configure `CLICKO_EDIT_ANALYSIS_PYTHON` com o caminho absoluto do interpretador, além de `CLICKO_EDIT_ANALYSIS_MODEL`. Limite de 10 minutos e 4K por material.
- **Homologação.** Use `scripts/validation/assembly_queue.py --production-services --model <diretório>` com a imagem construída e um MP4 de 15 s que contenha fala e mudanças de cena. O laboratório usa PostgreSQL, Redis, Celery e S3 compatível. O teste inclui upload, download assinado, análise pela fila e cancelamento. As imagens do laboratório devem estar disponíveis no Docker local.

O PySceneDetect analisa o vídeo preparado a 30 fps. O faster-whisper reconhece palavras com tempos de origem, usando CPU. O detector de nível de áudio sugere intervalos quietos entre palavras, preservando uma margem de 100 ms de cada lado. [PySceneDetect](https://www.scenedetect.com/docs/api.html) · [faster-whisper](https://github.com/SYSTRAN/faster-whisper).

## Acabamento da montagem

- **Transições.** Na lista de clipes, o campo opcional `transition` fica no clipe que entra. Inclua `kind` com `dissolve` ou `dip_to_black` e `durationFrames` de 2 a 90 quadros. Some os clipes e desconte as sobreposições para determinar a duração da faixa de áudio.
- **Legendas.** Em `captions`, use `startFrame`, `endFrame` e `text` no corte final, em ordem e sem sobreposição. Selecione `captionPosition` como `upper` ou `lower`. Anexe um WOFF2 de até 20 MB para usar o ID em `captionFontAssetId`. A Clicko usa a cor de marca no fundo escurecido, com texto branco. O worker usa FFmpeg com libass e DejaVu Sans como fonte padrão.
- **Volume.** Com `audioAssetId`, escolha `loudnessProfile` para normalizar em dois passos. Os alvos são `social` (−16 LUFS), `youtube` (−14 LUFS) e `broadcast` (−23 LUFS). A checagem do AAC decodificado usa ±1 LU e pico real máximo de −1 dBTP.
- **Checagem.** O relatório do MP4 exige decodificação bem-sucedida e marca preto a partir de 0,25 s, imagem estática a partir de 1 s e silêncio a partir de 0,35 s quando há faixa de áudio. O Estúdio exibe os horários antes do download. O Claude recebe os horários e o ID do último exportado. Julgue se o trecho é intencional antes de intervir. [Filtros do FFmpeg](https://www.ffmpeg.org/ffmpeg-filters.html).
- **Entrega editável.** Abra **Baixar sequência editável** na exportação. Extraia tudo e importe `sequencia.otio` ou `sequencia.xml`. Se houver arquivos offline, religue a pasta `media`. Use `legendas.srt` para editar o texto. Confira o acabamento contra o MP4, especialmente enquadramento, passagem pelo preto, estilo ASS e volume. O limite é de 1 GiB de originais por pacote. [OpenTimelineIO](https://opentimelineio.readthedocs.io/en/latest/tutorials/otio-timeline-structure.html).

## Cartela e voz sobre a música

- **Cartela.** Construa `docker build -t clicko-direction-templates:local workers/direction-templates` e configure `CLICKO_DIRECTION_TEMPLATE_IMAGE` com o ID SHA-256 dessa imagem no processo da API. O worker executa offline, com memória e duração limitadas. O modelo `brand-card-v1` aceita título, subtítulo, proporção, 30 a 180 quadros, fundo e destaque. O histórico preserva os parâmetros. O MP4 entra no acervo e pode ser usado pelo Claude no plano.
- **Música sob a fala.** Com faixas de voz e trilha separadas, envie `musicDucking: {}` junto à operação `mix`. Os padrões são limiar de −30 dB, razão 5:1, ataque de 20 ms e recuperação de 300 ms. A API aceita `thresholdDb`, `ratio`, `attackMs` e `releaseMs`. Mantenha os mesmos ganhos e o mesmo trecho na comparação. A trilha reduzida permanece candidata até a escolha editorial. [Filtro de compressão acionado por outra faixa](https://www.ffmpeg.org/ffmpeg-filters.html#sidechaincompress).
