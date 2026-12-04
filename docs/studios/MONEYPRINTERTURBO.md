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
