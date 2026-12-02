# Studio de Vídeo Clicko — entrega e validação local

O Studio de Vídeo funciona no ambiente DEV sem login. O fluxo local foi verificado desde o storyboard até a reprodução de um MP4 renderizado. Isso não equivale a homologação de geração de vídeo por IA.

## O que foi entregue

- **Navegação e projetos:** Vídeo abre em Gerar Vídeo. O botão Projetos mantém acesso ao catálogo real do workspace, com busca, revisão e reabertura. Geração, edição e anúncios compartilham o projeto em vez de criar duplicatas.
- **Storyboard:** roteiro editável por cena, duração, referência visual e indicação de transição; duas estruturas iniciais editáveis. O plano é salvo no documento, separado da timeline. Transições planejadas não são aplicadas automaticamente.
- **Editor:** busca e filtros de mídia, drag and drop, faixas de vídeo, áudio, sobreposição e títulos, cortes, aparo, duplicação, snap, zoom, playhead, bloqueio, visibilidade, ganho, enquadramento, fades, keyframes, desfazer/refazer e salvamento automático opcional. A prévia renderizada identifica sua revisão.
- **Anúncios e KLIC:** briefing de oferta, objetivo, público e plataforma. O roteiro pode ser preparado na conversa da KLIC, para revisar e enviar manualmente. O painel de assistência do editor continua conectado à API existente de comandos; não inventa operações indisponíveis.
- **Exportação:** FFmpeg produz MP4 H.264/AAC em resolução da sequência, HD ou Full HD, com FPS, bitrate-alvo e nome configuráveis. O render não modifica a resolução da sequência. Histórico, download e gravação na Biblioteca usam o fluxo real de tarefas. Um projeto vazio, sem conteúdo ativo, não pode iniciar render.

## Componentes e contratos

| Área | Arquivos e integração |
| --- | --- |
| Navegação | `src/studios/studioNavigation.ts`, `StudiosWorkspace.tsx`, `ClickoStudioView.tsx`, `video/VideoProjectCatalog.tsx` |
| Projeto e storyboard | `src/studios/video/VideoStudio.tsx`, `videoModel.ts`, `VideoGenerationPanel.tsx`, `videoProduction.ts`, `video-production.css`, `video-studio.css`; documentos e uploads existentes, plano em `composition.narrative.videoProduction` |
| Edição e KLIC | `src/studios/video/CanonicalVideoEditor.tsx`, `canonicalTimeline.ts`, `canonical-video.css`, `src/components/FloatingAIAssistant.tsx`; timeline e comandos com controle de revisão |
| Backend | `backend/app/routers/studio_video.py`, `domain/studios/timeline_editor.py`, `services/studios/timeline_editor.py`, `providers/studios/timeline_ffmpeg.py`; capacidade, validação, tarefa idempotente, render e entrega |

A consulta de geração lê a configuração local; não consulta provedores. Com um adaptador elegível, a solicitação usa a rota existente de geração por cena, com confirmação explícita, validação de direitos e controle de cota do servidor. Um envio sem confirmação de recebimento pode ser conferido pela mesma chave, sem reenvio automático.

## Limites e próximos testes

- O DEV não está autorizado a gastar. Nenhuma chamada externa, inferência paga ou alteração de chave foi feita. Para homologar geração, falta executar uma cena curta com provedor autorizado, conferir o arquivo devolvido, revisar sua reutilização e validar cancelamento/reconciliação com tarefas reais.
- Motion Design preserva os fluxos local e nativo existentes. Os adaptadores nativos e suas dependências de execução não foram homologados neste ambiente.
- Controles de geração que o adaptador não expõe — como FPS, resolução e qualidade arbitrários — não são apresentados como funcionais. HD e Full HD são opções do **render local**, não uma promessa de saída do modelo.
- 2K/4K não são oferecidos pelo render local atual (até 1920 px no lado maior). Não foram adicionados agrupamento, reversão, congelamento, rampa de velocidade, EQ/remoção de ruído, legenda automática, edição pelo ritmo, novos filtros avançados ou geração automática de versões de anúncios. Esses itens exigem evolução e validação dos contratos/motores correspondentes.
- Na inspeção visual foi corrigida uma colisão de CSS que pintava os campos do briefing de laranja. O preenchimento agora segue o tema do Studio, sem alteração na folha de estilos global.

## Validação

- Tipagem TypeScript e compilação de produção.
- 294 testes Node (incluindo privacidade de arquivos); 15 testes focados de backend, com FFmpeg/ffprobe reais, incluindo resolução, FPS, nome de arquivo, revisão e prevenção de render vazio.
- Navegador em perfil DEV separado: persistência do storyboard, editor, reprodução do MP4 vertical HD, busca de projeto, preparação do roteiro sem envio e storyboard responsivo em tema claro.

Não houve push, deploy, mudança de autenticação nem alteração nos projetos do perfil principal pelos testes.
