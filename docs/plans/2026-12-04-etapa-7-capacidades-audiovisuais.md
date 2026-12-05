# Clicko · Etapa 7 · Capacidades audiovisuais

Linha de base v0.6.1. O escopo vem do [plano compartilhado](https://chatgpt.com/space/page_5fc6c59e39b881919ed27223c7a9bd85) e da auditoria audiovisual. Cada prova produz um arquivo que pode ser inspecionado. O Claude mantém a decisão sobre o uso de cada efeito no corte. A homologação local usa planos de teste e execução sem gasto de API.

| Capacidade | Prova de aceitação |
|---|---|
| Cartela de marca com Revideo | Exportar duas variações de um modelo paramétrico, conferir texto, cor, formato e duração, anexar o MP4 à montagem. |
| Música sob a fala | Exportar variantes com e sem redução automática. Conferir atenuação durante a fala, preservação da voz e retorno da música, mantendo ganho manual. |
| Demucs | Separar uma fonte controlada com faixas de referência. Medir duração, reconstrução e vazamento entre voz e acompanhamento. |
| RIFE | Gerar intermediários de uma amostra sem emendas e comparar com o quadro de referência. |
| Real-ESRGAN | Ampliar amostra com referência em alta definição, medir dimensão e conferir contornos e texto. |
| BiRefNet | Gerar máscara de amostra com recorte anotado, conferir bordas e transparência. |
| Wan 2.2 | Validar a configuração do worker, o checkpoint e o hardware. Gerar um plano curto e registrar custo, duração e arquivo decodificável quando houver host compatível. |

Modelos experimentais entram como provas independentes. Disponibilidade no Estúdio exige evidência do runtime e compatibilidade com o acervo.

## Homologação local no Estúdio

- O navegador renderizou duas variantes do mesmo modelo com Revideo 0.11.0. Café Aurora ficou em 720×1280, com 60 quadros. Estúdio Horizonte ficou em 720×720, com 90 quadros. Ambas saíram a 30 fps. O navegador recuperou os dois clipes pelo acervo e exportou a montagem com uma cartela inserida, preservando os 120 quadros do corte.
- Na comparação de 4 s da mixagem com ganho manual fixo, a trilha cedeu 6,57 dB no trecho falado e recuperou o nível de origem no trecho final. A componente usada como voz seguiu igual na precisão de 0,01 dB. Os sinais controlados medem o processamento. A compreensão de uma locução real exige escuta separada.
- O Claude recebe a ferramenta de cartela quando a imagem está configurada. Este ensaio local usou decisões de teste no Estúdio, com US$ 0 de API. A escolha em sessão com o Claude real continua por validar.

### Comparação com locução de produção

O motor de mixagem da versão 0.7.1 processou os primeiros 10 s do Café Aurora. A amostra usa a locução pt-BR sintetizada anteriormente e a trilha existente, em faixas independentes. A versão A usou ganho manual fixo. A versão B manteve os ganhos e aplicou a redução padrão. Ambas duraram 10 s, com −23,6 LUFS na A e −23,8 LUFS na B. Os picos reais foram −7,9 e −8,0 dBTP. Para medir a trilha, foi subtraída uma renderização da voz isolada, alinhada à mesma montagem. O limiar do limitador ficou acima dos picos de ambos os WAVs.

| Trecho | Janela (s) | Variação da trilha em B |
|---|---:|---:|
| Antes da fala | 0,12–0,55 | 0,00 dB |
| Primeira frase | 1,00–3,40 | −4,45 dB |
| Pausa entre frases | 4,80–5,10 | 0,00 dB |
| Segunda frase | 5,60–7,00 | −6,13 dB |
| Pausa final | 8,80–9,70 | 0,00 dB |

O resultado confirma a redução dinâmica com material de produção, com custo externo de US$ 0. A escuta comparativa de compreensão e preferência permanece em aberto.

## Resultado das provas independentes

| Candidato | Evidência de bancada | Estado |
|---|---|---|
| Demucs htdemucs | Em 6 s com voz sintética e acompanhamento conhecidos, a voz separada passou de −1,56 para 15,52 dB de SI-SDR, e o acompanhamento passou de 1,52 para 10,42 dB. | Validado separadamente. Falta escuta de voz natural com música e ruído. |
| RIFE v4.6 | No deslocamento controlado de 16 px, o erro médio absoluto do intermediário foi 0,063/255 contra 3,525/255 da fusão dos extremos. | Validado separadamente para pares sem corte. |
| Real-ESRGAN x4plus | Ampliou 96×96 para 384×384. O erro médio absoluto foi 2,437/255 contra 1,125/255 do bicúbico. | Candidato sem aprovação automática. Exige avaliação em imagem real. |
| BiRefNet General Lite | A máscara estática atingiu IoU de 0,893 e erro absoluto médio de alfa de 0,023 numa xícara sintética com máscara conhecida. | Validado separadamente para imagem. Estabilidade em vídeo segue em aberto. |
| Wan 2.2 TI2V-5B | A RTX 2050 local tem 4 GB de VRAM. Essa configuração está abaixo dos 24 GB indicados para a execução oficial testada pelo projeto Wan. | A geração permanece pendente de host compatível. |

As provas usam `scripts/validation/advanced_media.py` com binário ou pesos locais. Os JSONs registram a identidade do artefato, o tempo e a métrica comparativa. Origem dos candidatos. [Demucs](https://github.com/facebookresearch/demucs) · [RIFE NCNN](https://github.com/nihui/rife-ncnn-vulkan) · [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) · [BiRefNet](https://github.com/ZhengPeng7/BiRefNet) · [Requisitos do Wan 2.2](https://github.com/Wan-Video/Wan2.2#run-text-image-to-video-generation).

### RIFE com planos do Café Aurora

Ensaio local com RIFE v4.6 nos planos originais de servir, grãos e coar. Em cada plano, os quadros 15 e 17 (contagem a partir de zero) entraram no modelo. O quadro 16 ficou reservado para comparação. Os três quadros foram decodificados com FFmpeg e redimensionados para 320 px de largura, preservando a proporção. A tabela registra o erro absoluto médio dos canais RGB na escala 0–255. Valores menores indicam maior proximidade do quadro original.

| Plano | Repetição do quadro anterior | Fusão 50/50 | RIFE |
|---|---:|---:|---:|
| Servir | 1,150 | 0,706 | 0,385 |
| Grãos | 0,665 | 0,613 | 0,627 |
| Coar | 0,304 | 0,336 | 0,296 |

O RIFE teve o menor erro em dois dos três quadros. A fusão simples ficou à frente no plano dos grãos. A amostra permite recomendar comparação por plano. A fluidez em reprodução, as bordas em movimento e o resultado em resolução de entrega ainda precisam de avaliação. Custo de API de US$ 0.
