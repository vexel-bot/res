# Clicko · Evolução da montagem audiovisual

[Fonte no plano compartilhado](https://chatgpt.com/space/page_4c4c5e3c285c81919816e57310ede584)

Este arquivo preserva as decisões da página e registra a implementação no repositório. Para o andamento geral, consulte [[Roadmap]] e [[Devlog]].

Queremos acompanhar a evolução da montagem na Clicko e demonstrar, com trechos dos cinco filmes do laboratório, o que melhorou para quem dirige a edição.

## Implementação e evidências · 03/12/2026

A implementação inicial está na versão 0.1.0. O complemento foi desenvolvido na Dev-Sparda e validado localmente em Windows com FFmpeg, MoneyPrinterTurbo e Docker Linux. As caixas marcadas indicam itens conferidos pelo Codex no código, nos testes e nos materiais do laboratório. Assuntos que ainda dependem de credencial, infraestrutura publicada ou avaliação humana permanecem abertos.

| Identificadores | Resultado verificado | Evidência |
|---|---|---|
| H1–H3, 1.1–1.3 | Cinema preserva duas análises. O caso simulado de 5,15 s em 5 s mostra 0,15 s de excesso. O teste de Lua registra 0,37 s após a fala, separado do intervalo de leitura. Outro projeto não recebe essas revisões. | Testes de direção e captura do histórico |
| 2.1–2.3 | A janela aceita durações diferentes antes e depois da emenda. Em Guarda-chuva, a prévia de 3,8 s cobre o encaixe e o evento de 6,14 s. Correlação local com o exportado indicou deslocamento de zero amostras nessa janela. | Par de vídeos e quadros do encaixe |
| 3.1–3.3 | A comparação usa a mesma emenda com mixagens distintas. A escolha com justificativa fica no histórico. Os dois pares de escuta estão preparados. | WAVs de Luz e Botão perdido |
| 4.1–4.5 | Dez famílias inventariadas. Dos 75 guias instalados, 71 estão disponíveis como texto para a API neste ambiente. Lua foi montada com cena original e releitura de seis segundos, ambas em vídeos de 15 s com áudio decodificado idêntico. | Inventário, dois MP4 e duas prévias |
| I1–I5 | Catálogo básico também funciona sem arquivos locais. Simulações cobrem guia ausente, saldo insuficiente, reserva sob resultado desconhecido e nova tentativa explícita. | Testes de integração com resposta simulada |
| E1–E6 | O contêiner recusa pacote fora do catálogo. O cancelamento preservou o MP4 válido. A construção verifica origem, licença declarada, versão e integridade das dependências npm. | Build do contêiner e testes de renderização |

### Validação que falta

- Claude real está sem credencial habilitada no espaço de avaliação. A integração foi testada com respostas simuladas. O teto aprovado continua em US$ 2 e o gasto foi US$ 0.
- Falta escuta comparativa sem legenda em Luz e escuta A/B em Botão perdido. Nenhuma versão foi escolhida por preferência humana.
- A comparação de Lua comprova a troca de cena e a preservação do áudio. Falta medir se a releitura torna a explicação mais clara em uma primeira exibição e observar o Claude escolhendo a técnica.
- A instalação automática usa dependências verificadas no catálogo da imagem. Novas bibliotecas fora desse catálogo precisam ser verificadas e incluídas antes da execução. A habilitação do renderizador no ambiente publicado permanece pendente.

## Escopo

- Claude dirige a edição. Validar localmente e reservar uma parcela limitada da API do Claude para avaliar decisões criativas.
- Detalhar cada entrega com dependências, tarefas, critérios de conclusão e evidências. Usar a Dev-Sparda para desenvolvimento e a main como referência do que foi publicado.

## Quatro entregas confirmadas

A sequência e os testes abaixo são propostas. As caixas abaixo refletem o estado da verificação. Registrar responsável, versão, evidência e impedimento antes de avançar de desenvolvimento para validação e publicação.

### Histórico completo por projeto

Cada revisão preserva a versão analisada, o diagnóstico, a decisão do Claude, a justificativa e o custo. Ao reabrir o projeto, será possível comparar revisões das quatro entregas.

- [x] H1. Vincular cada análise à versão da montagem e aos materiais usados. Guardar novas revisões sem sobrescrever as anteriores.
- [x] H2. Indicar quais conclusões precisam de revisão após uma alteração. Abrir o histórico e comparar versões sem chamar a API.
- [x] H3. Validar com duas versões de Cinema. Reabrir o projeto, recuperar as duas análises, conferir o custo acumulado e verificar que outro projeto não exibe esses registros.

## 1. Voz e tempo de leitura

- [x] 1.1 Importar intervalos opcionais de fala e texto legível junto ao plano do Claude. Preservar projetos antigos. Indicar dados ausentes quando houver apenas a mixagem.
- [x] 1.2 Calcular início e fim de cada cena a 30 quadros por segundo. Exibir separadamente excesso de fala, pausa e tempo visível do texto. Permitir que o diretor mantenha falas que cruzem cortes de propósito.
- [x] 1.3 Simular a fala original de Cinema com 5,15 s em 5 s e conferir o excesso de 0,15 s. Em Lua, mostrar 0,37 s de pausa após a fala sem presumir quanto tempo houve para leitura. Anexar relatório e captura.

## 2. Decupagem e prévia dos cortes

- [x] 2.1 Reutilizar os tempos da entrega 1. Selecionar uma emenda e definir a janela antes e depois dela. Limitar a janela às bordas do filme.
- [x] 2.2 Gerar apenas o trecho local com o enquadramento, ponto de origem e áudio da montagem final. Invalidar a prévia após mudança de clipe, duração ou som.
- [x] 2.3 Em Guarda-chuva, comparar a prévia ao mesmo trecho exportado. Conferir quadro do encaixe e sincronismo do clique. Guardar o par de trechos e o parecer editorial.

## 3. Direção e comparação sonora

- [x] 3.1 Usar a janela da entrega 2 para alternar versões no mesmo instante. Começar com duas mixagens e depois permitir escuta isolada de voz, música, ambiente e efeitos.
- [x] 3.2 Registrar a escolha do diretor e consolidar as faixas em uma mixagem compatível com MoneyPrinterTurbo. Verificar duração, sincronismo e se a exportação reproduz a escolha.
- [ ] 3.3 Em Luz de leitura, comparar a compreensão da marca por escuta sem legenda. Em Botão perdido, testar troca de trilha mantendo voz e efeitos. Guardar A/B, escolha e motivo.

## 4. Motion graphics dirigido pelo Claude

O Claude poderá escolher e combinar técnicas por cena. A Clicko fornecerá os recursos disponíveis e preservará as escolhas no histórico do projeto.

- [x] 4.1 Avaliar Video Shotcraft, Bang Motion, Claude Animation Skills, Motion Skills, Anything2Explainer, Vox Director, Cinetic, OpenChatCut, Motionmaxxing e Claude Shorts. Confirmar autoria, licença, versão, dependências, custo e formato de saída. Documentar os motivos de inclusão ou exclusão.
- [x] 4.2 Distinguir instruções criativas, ferramentas de renderização e editores completos. Verificar o que chega ao Claude pela API e pelo Claude Code. Testar se uma competência indisponível pode ser ignorada sem perder o projeto.
- [x] 4.3 Propor um catálogo por finalidade com exemplo, limites e requisitos. Apresentar o catálogo ao Claude e carregar em detalhe apenas as técnicas que ele escolher. Registrar versões, combinação e justificativa.
- [x] 4.4 Usar Fases da Lua para comparar o corte original com uma cena que mostre a mudança da área iluminada. Manter narração e duração para isolar o impacto visual. Conferir leitura pela entrega 1, emendas pela 2 e sincronismo pela 3.
- [ ] 4.5 Validar o caminho da cena até a montagem e a reabertura do projeto. Guardar as duas prévias, o parecer de quem assistiu e o custo. Distinguir o teste local da demonstração de escolha autônoma pelo Claude real.

## Testes com Claude

Para a comparação A/B de Fases da Lua, foi autorizado um teto total de US$ 3. O perfil dessa avaliação reserva US$ 1 para motion e preserva as três parcelas anteriores. A alteração vale para o perfil configurado. Veja [[Estúdio de Vídeo]].

**Teto aprovado de US$ 2 para as três primeiras entregas somadas**, incluindo repetições. A divisão proposta reserva US$ 0,50 para voz, US$ 0,75 para cortes e US$ 0,75 para som. Testar localmente primeiro. Antes de cada chamada, verificar se o custo máximo cabe no saldo restante. Se não for possível garantir o limite, continuar apenas com testes locais. Registrar gasto, saldo, decisão inicial e revisão do Claude. Confirmar a inteligibilidade por escuta humana. A quarta entrega começa com validação local. Uma avaliação paga de motion depende de redistribuição aprovada dentro do teto.

## Acompanhamento

GitHub registra tarefas, testes e publicações. O Obsidian guarda decisões técnicas no cofre de desenvolvimento e aprendizados criativos no audiovisual. Este plano resume avanço, evidências, impedimentos e custos. Em 03/12/2026, foram instalados localmente 75 guias para Claude Code. Cabeçalhos e nomes verificados. Na época da instalação, a seleção pelo Claude, a API e a renderização ainda estavam pendentes. Gasto da instalação de US$ 0.

### Como verificar o avanço

Cada tarefa terá o mesmo identificador no GitHub, no plano e nas notas relacionadas. A proposta é registrar responsável, estado, próximo passo, evidência, custo acumulado e motivo de eventual bloqueio. Ao validar, anexar o resultado do teste. Ao publicar, vincular a alteração na main e a entrada do Devlog.

### Como o Claude recebe as técnicas

Na versão de partida, o [estúdio](https://github.com/vexel-bot/res/blob/main/src/studios/video/VideoAssemblyStudio.tsx#L163) exporta um briefing para entrega manual. Os guias instalados no computador não chegam automaticamente à API.

No teste de Fases da Lua, o Claude recebe a intenção da cena, os tempos de fala e um catálogo resumido. Ele escolhe uma técnica e consulta o guia. A revisão deve registrar a escolha, o motivo e a versão do material. Uma cena produzida à parte volta à montagem como clipe.

**Decisão para a primeira versão.** Toda a consulta acontece na Clicko pela API do Claude. O usuário inicia a produção no estúdio, acompanha as decisões e recupera a revisão ao reabrir o projeto. A consulta dispensa a troca manual de arquivos.

### Integração comum às quatro entregas

- [x] I1. Antes dos testes de direção, inventariar no servidor os guias e as notas audiovisuais autorizadas. Registrar versão, finalidade, licença e dependências. Distinguir guia consultável de técnica executável. Simular um ambiente sem os arquivos locais.
- [x] I2. Enviar ao Claude o briefing, a revisão atual e um índice compacto. Permitir buscar e ler apenas os trechos escolhidos pelo Claude. Excluir caminhos pessoais, credenciais e dados de outros projetos.
- [x] I3. Vincular pedidos, respostas e custos ao histórico H1. Exibir quais materiais foram consultados, qual decisão foi tomada e se há uma prévia. Se houver falha, preservar a última montagem e impedir cobrança duplicada por reenvio automático.
- [ ] I4. Testar com respostas simuladas os casos de guia ausente, orçamento insuficiente, interrupção e retomada. Confirmar que abrir o histórico não gera chamada. Registrar separadamente o resultado de uma consulta real dentro da verba aprovada para as entregas 1 a 3.
- [x] I5. Em Fases da Lua, conferir a diferença entre o Claude consultar uma técnica e a Clicko produzir um clipe reproduzível. A validação local de motion não comprova uso real da API.

### Criação programática livre

**Decisão.** O Claude pode escrever código para cenas 2D e 3D, combinar tecnologias disponíveis, gerar prévias e revisar a cena dentro da Clicko. O projeto preserva o último corte válido até a nova versão ficar pronta.

#### Execução proposta para a entrega 4

- [x] E1. Informar ao Claude os recursos disponíveis e as versões testadas. Antes de iniciar a cena, definir duração, resolução, taxa de quadros, materiais permitidos e formato de saída.
- [x] E2. Executar cada tentativa em espaço isolado e temporário, com materiais de entrada somente para leitura, pasta de saída própria e limites de tempo, memória e disco. Manter credenciais da API fora da renderização.
- [x] E3. Produzir uma prévia e devolver ao Claude quadros selecionados, tempos e falhas de renderização. Salvar código, versões, justificativa e custo por tentativa. Permitir cancelar e retomar da última versão válida.
- [x] E4. Validar duração, dimensões e reprodução antes de inserir o clipe na montagem. Conferir a emenda na prévia da entrega 2 e a sincronia na entrega 3.
- [x] E5. Testar uma cena 2D com texto e uma cena 3D com iluminação em Fases da Lua. Reproduzir o resultado salvo, simular uma dependência ausente e interromper uma renderização. Confirmar que nenhum teste destrói a versão anterior.

#### Instalação automática de bibliotecas

**Decisão.** Instalar automaticamente dependências gratuitas de fontes confiáveis no ambiente isolado. Registrar versões e pedir autorização antes de qualquer serviço pago ou permissão adicional.

- [x] E6. Antes de E3, validar origem, licença, versão e integridade das dependências diretas e indiretas. Separar a instalação da renderização. Se a verificação falhar, oferecer ao Claude uma alternativa instalada e registrar o motivo. Testar instalação permitida, pacote recusado e reprodução com as mesmas versões.

### Ordem de implementação e revisão

1. Construir o histórico e a consulta pela API. Confirmar isolamento entre projetos e controle do orçamento com respostas simuladas.
2. Validar voz e leitura. Usar a mesma linha do tempo nas prévias e depois na comparação sonora. Registrar evidências separadas de cada entrega.
3. Construir o ambiente de cenas da entrega 4. Na versão de partida, a montagem aceitava apenas clipes prontos a 30 quadros por segundo. Validar o executor em 2D e 3D sem reativar o Craft.
4. Conferir a reprodução do projeto e os custos. Distinguir em cada entrega teste local, avaliação pelo Claude real e publicação na main.

## Questões em aberto

O escopo está aprovado. A validação com Claude real e a avaliação de motion continuam sujeitas à credencial e à distribuição do orçamento descritas acima.
