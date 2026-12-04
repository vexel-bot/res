# Clicko · Etapa 6 · Organização do repositório e validação

04/12/2026. Linha de base da implementação: v0.6.0, commit `dea718f70`. O [plano aprovado](https://chatgpt.com/space/page_5fc6c59e39b881919ed27223c7a9bd85) define quatro frentes. A validação desta etapa usa o Estúdio e um plano de teste preparado para reproduzir o fluxo de edição. O usuário optou por dispensar o Claude neste ensaio.

## 1. Crafts, acervo e experimentos

- Identificar quem consome as rotas, fontes, modelos e imagens de build dos Crafts, HeyGem e experimentos de voz, avatar e imagem. Distinguir motores ativos, leitura de projetos persistidos e bancada experimental.
- Retirar do caminho de build os componentes aposentados. Preservar a revisão de origem e as instruções de recuperação. Manter formatos, migrações, vínculo com o armazenamento e acesso autenticado ao acervo.
- Abrir um projeto antigo, baixar um vídeo e um material e comparar os bytes com a origem. Confirmar que outro cliente recebe acesso negado. Conferir os componentes presentes na imagem do worker.

## 2. Relatórios e aplicativo paralelo

- Classificar documentação de operação, registros históricos e relatórios internos. Centralizar a documentação de operação em `docs/`. Guardar os relatórios restritos em diretório local fora do Git e verificar a cópia antes de retirar entradas da árvore atual.
- Rastrear os consumidores de `ai-studios-novo`. Preservar na KLIC a geometria já incorporada e o vínculo com a revisão de origem. Se a pasta não for uma dependência do aplicativo, arquivar o demonstrador independente por revisão recuperável.
- Conferir que a KLIC carrega a face e que o Estúdio abre, monta e exporta depois da limpeza. A retirada da árvore atual não reescreve o histórico.

## 3. Rotas e comando de verificação

- Separar a recuperação local de jobs, a admissão de materiais e a consulta do acervo das rotas responsáveis por edição e render. Preservar URLs, respostas, escopo, códigos de erro e idempotência. Manter as suítes existentes acessíveis.
- Criar um comando de verificação que reúna Node, Python e Playwright. Contar casos executados, aprovados, falhos e pulados. Um teste obrigatório pulado deixa a validação incompleta.
- No navegador, montar um ensaio com clipes prontos, transição e legenda. Baixar MP4 e sequência editável. Conferir que o MP4 decodifica e que a duração corresponde ao plano. Repetir a consulta e o download no acervo antigo.

## 4. Imagens, documentação e publicação

- Construir e inspecionar a imagem do aplicativo e do worker com as mesmas definições usadas no fluxo de produção. Registrar ID, componentes e tamanho em bytes. Comparar o worker com a base da etapa 2 e distinguir da imagem da etapa 4, que acrescentou a análise de materiais.
- Consultar evidência de implantação antes de atribuir o resultado ao ambiente publicado. Quando houver apenas imagens construídas localmente, registrar esse ambiente.
- Atualizar README, mapa, Roadmap e Devlog com o motor FFmpeg, a compatibilidade de projetos antigos, o padrão local sem gasto e o teto da avaliação paga. Preservar e executar os cinco testes do Devlog.
- Publicar as alterações na `main` e conferir a execução no GitHub. Anexar aos resultados a evidência do navegador, o inventário de componentes e os totais das suítes.
