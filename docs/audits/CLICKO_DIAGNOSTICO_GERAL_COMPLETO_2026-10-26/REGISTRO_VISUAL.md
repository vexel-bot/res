# Registro de conferência no navegador

Navegador real disponível. Capturas privadas, sem inferência, upload, alteração de credencial ou projeto novo. Dimensão de conteúdo pode ser15px menor que viewport por scrollbar. Headings do inventário DOM podem incluir seções ocultas; a avaliação visual usa a imagem, não a simples existência do nó. Capturas prematuras de loading foram substituídas pelas finais com mesmo nome.

| Captura | Rota | Conteúdo px | Overflow horizontal global | Alcance | Artefatos privados |
| --- | --- | --- | --- | --- | --- |
| desktop-dashboard | /dashboard | 1425×900 | False | Captura + DOM; não submissão de formulário | desktop-dashboard.jpg / .txt |
| tablet-dashboard | /dashboard | 753×1024 | False | Captura + DOM; não submissão de formulário | tablet-dashboard.jpg / .txt |
| mobile-dashboard | /dashboard | 375×844 | False | Captura + DOM; não submissão de formulário | mobile-dashboard.jpg / .txt |
| desktop-image-generate | /studios/image/generate | 1425×900 | False | Captura + DOM; não submissão de formulário | desktop-image-generate.jpg / .txt |
| desktop-motion | /studios/video/motion | 1440×900 | False | Captura + DOM; não submissão de formulário | desktop-motion.jpg / .txt |
| desktop-motion-export | /studios/video/motion | 1440×900 | False | Captura + DOM; não submissão de formulário | desktop-motion-export.jpg / .txt |
| tablet-motion | /studios/video/motion | 768×1024 | False | Captura + DOM; não submissão de formulário | tablet-motion.jpg / .txt |
| mobile-motion | /studios/video/motion | 390×844 | False | Captura + DOM; não submissão de formulário | mobile-motion.jpg / .txt |
| desktop-klic | /klic | 1440×900 | False | Captura + DOM; não submissão de formulário | desktop-klic.jpg / .txt |
| desktop-library | /library | 1425×900 | False | Captura + DOM; não submissão de formulário | desktop-library.jpg / .txt |
| desktop-calendar | /calendar | 1425×900 | False | Captura + DOM; não submissão de formulário | desktop-calendar.jpg / .txt |
| desktop-connections | /connected-accounts | 1440×900 | False | Captura + DOM; não submissão de formulário | desktop-connections.jpg / .txt |
| desktop-clients | /clients | 1440×900 | False | Captura + DOM; não submissão de formulário | desktop-clients.jpg / .txt |
| desktop-approvals | /approvals | 1440×900 | False | Captura + DOM; não submissão de formulário | desktop-approvals.jpg / .txt |
| desktop-automations | /automations | 1440×900 | False | Captura + DOM; não submissão de formulário | desktop-automations.jpg / .txt |
| desktop-analytics | /analytics | 1440×900 | False | Captura + DOM; não submissão de formulário | desktop-analytics.jpg / .txt |
| desktop-team | /team | 1440×900 | False | Captura + DOM; não submissão de formulário | desktop-team.jpg / .txt |
| desktop-settings | /settings | 1425×900 | False | Captura + DOM; não submissão de formulário | desktop-settings.jpg / .txt |
| desktop-image-edit | /studios/image/edit | 1440×900 | False | Captura + DOM; não submissão de formulário | desktop-image-edit.jpg / .txt |
| desktop-video-create | /studios/video/create | 1425×900 | False | Captura + DOM; não submissão de formulário | desktop-video-create.jpg / .txt |
| desktop-video-edit | /studios/video/edit | 1425×900 | False | Captura + DOM; não submissão de formulário | desktop-video-edit.jpg / .txt |
| desktop-ad-create | /studios/advertising/create | 1425×900 | False | Captura + DOM; não submissão de formulário | desktop-ad-create.jpg / .txt |
| desktop-ad-creatives | /studios/advertising/creatives | 1425×900 | False | Captura + DOM; não submissão de formulário | desktop-ad-creatives.jpg / .txt |
| desktop-composition | /studios/tools/composition | 1440×900 | False | Captura + DOM; não submissão de formulário | desktop-composition.jpg / .txt |
| desktop-editorial | /studios/tools/editorial | 1425×900 | False | Captura + DOM; não submissão de formulário | desktop-editorial.jpg / .txt |
| desktop-motion-playback | /studios/video/motion | 1440×900 | False | Captura + DOM; não submissão de formulário | desktop-motion-playback.jpg / .txt |

## Reprodução do fixture existente

```json
[
  {
    "currentTime": 5,
    "duration": 5,
    "ended": true,
    "paused": true,
    "readyState": 4,
    "videoHeight": 720,
    "videoWidth": 1280
  }
]
```

Player acionado por teclado no controle de vídeo; observed paused=false e currentTime avançando, depois ended=true/currentTime=5/duration=5/readyState=4, sem erro de mídia. Isso é execução real de reprodução do fixture offline, não do Gemini. Modal fechado e override de viewport resetado ao final.

## Achados visuais

- Desktop: nove ferramentas Studios visitadas, mais Dashboard/KLIC/Biblioteca/Calendário/Conexões/Clientes/Aprovações/Jornadas/Analytics/Equipe/Configurações.
- Dashboard e Motion em390×844,768×1024,1440×900: sem overflow global na amostra; não certifica clipping interno.
- Plano da sidebar compacta cortado nas capturas Motion tablet/mobile (UX-04); texto e botão comercial parcialmente ilegíveis.
- GerarImagem e criativos exibem indisponibilidade após checar serviço; não foi tentada inferência.
- EditarVídeo vazio oferece estrutura de leitura e informa motor nativo indisponível; editor canônico depende de abrir documento compatível.
- Tema claro, todos os drawers/modais, auth comercial, voz e gestos touch não foram homologados integralmente.
