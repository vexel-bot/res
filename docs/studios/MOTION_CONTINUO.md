# Motion Design contínuo e silencioso

O modo reaproveita o projeto canônico do Motion Design. O planejador local por
regras pode ser acionado em um projeto vazio com, por exemplo,
“Crie motion design procedural contínuo sem áudio de 35 segundos”, seguido
dos títulos desejados entre aspas. A proposta continua sujeita à revisão e à
aplicação da edição pelo fluxo de tarefas do Studio.

## Arquitetura

O contrato de direção criativa Gemini aceita, opcionalmente,
`visualMode: "continuous_silent"`. O compilador aceita somente o contrato
declarativo validado; não executa código, comandos de modelo ou URLs. O fluxo
anterior continua sendo o padrão. A admissão do Gemini, suas cotas, o primeiro
teste curto e o orçamento zero continuam inalterados.

O compilador produz camadas canônicas editáveis de texto e formas. Partículas,
planos, linhas e núcleo permanecem na timeline e interpolam entre as posições,
escalas, rotações e opacidades de cada capítulo. Os títulos são revelados por
palavras. A profundidade vem de sobreposição e parallax 2D, não de uma câmera
ou malha 3D. A composição silenciosa usa o mesmo renderizador FFmpeg, porém
não insere nem mapeia qualquer faixa de áudio. Projetos convencionais continuam
usando AAC.

O fluxo reaproveita autenticação, permissões, histórico de revisões, proposta,
fila com cancelamento, verificação de revisões, recuperação da entrega e
Biblioteca. Não instala outro motor nem muda a navegação. Remotion e Motion
Canvas têm contratos e experimentos próprios no repositório; não foram
ativados. GSAP, WebGL e Three.js não são necessários para esta entrega.

## Prova: A Força de uma Ideia

O script `scripts/verify-continuous-motion.mjs` cria e reabre o documento por
meio do servidor DEV, aplica a proposta local e aguarda o render da Clicko.
A composição tem 1080 × 1920, 30 fps, 35 segundos, 5 capítulos, 21 camadas,
469 keyframes e não usa imagens externas ou clipes. O mesmo identificador de
pedido permite retomar a consulta sem criar uma segunda exportação.

O render é real; a direção de prova usa regras locais e **não** é uma resposta
de LLM. O ambiente de prova não tinha Gemini habilitado para essa execução nem
Ollama respondendo. Não foi feita inferência externa. O próximo teste de IA
deve usar um provedor autorizado no Studio com modelo, custo e quota
confirmados, mantendo a validação antes da aplicação.

## Limites

Não inclui simulação física, malhas 3D, morph vetorial arbitrário, tipografia
extrudada, desintegração por letra, máscaras editáveis novas, geração de
ilustrações ou vídeo por modelo, nem retomada por quadro. A fila pode retomar
a entrega já produzida; se o processo FFmpeg for interrompido antes de produzir
um arquivo válido, o render precisa ser refeito.

## Referência anexada e segunda prova: Ideias em movimento

Referência: `videoplayback.mp4`, 15,79 s, 360 × 640, 30 fps, H.264/AAC.
Foi inspecionada em uma amostra de seis quadros por segundo e em quadros de
maior resolução nos momentos de transição. A exportação Clicko permanece
silenciosa, mesmo quando a referência contém AAC.

| Tempo | Observação | Tradução para o motor |
| --- | --- | --- |
| 0–3 s | Painel claro dominante, painel traseiro em escala menor, conteúdo azul cresce em sua área. | Dois planos persistentes com inclinação e movimento independentes, escala e revelação por máscara. |
| 3–7 s | Objetos ilustrativos entram e saem por deslocamento; alguns cruzam as bordas. Luz e sombras separam as superfícies. | Motivos vetoriais originais, gradientes e deslocamento com easing. |
| 7–11 s | Pílulas e palavras ganham área; títulos se ampliam e mudam a hierarquia. | Máscara direcional animada, escala e deslocamento da tipografia. |
| 11–15,79 s | Metáforas visuais se alternam; a arquitetura dos cartões continua, com uma faixa azul na base. | Mesmas camadas vetoriais passam de órbita a gráfico e voltam a convergir; linha condutora e selo final. |

A perspectiva no vídeo é visualmente compatível com 2,5D, mas não é possível
inferir com certeza a técnica de origem a partir do MP4. Não há evidência
suficiente de simulação de partículas ou morph de malhas; boa parte do
efeito percebido vem de sobreposição, recortes, entrada por posição,
transformação de escala e composição tipográfica. Foram evitados logos,
imagens, textos proprietários e reutilização dos quadros da referência.

`editorial_depth_silent` mantém geometria e texto editáveis. O monitor do Studio
e o render local compartilham projeção afim, máscaras de revelação e as
curvas existentes. A direção offline está explicitamente separada da
direção por modelo. O perfil melhora a correspondência estrutural, mas
não reproduz a riqueza de objetos ilustrados, perspectiva 3D real,
desfoque de movimento da fonte ou o acabamento de cada troca de objeto.

A segunda revisão editorial preserva a versão anterior como outro projeto.
O painel traseiro ganha um eco gráfico independente; o painel frontal tem
um módulo azul que acompanha as formas animadas, e a escala dos títulos
ultrapassa brevemente o tamanho final para marcar a entrada. Os impulsos
dos painéis alternam a direção entre capítulos, sem reiniciar o palco.

A revisão 3 amplia os painéis, muda os objetos persistentes entre constelação,
ritmo, lente óptica concêntrica e selo, e abre espaço para um capítulo de tipo
ampliado. Continua dentro dos limites de 24 camadas e 32 keyframes por camada.
Não usa inferência externa nem apresenta a direção determinística como IA.
Os MP4 das revisões anteriores são preservados. A metáfora óptica vetorial
não equivale aos objetos ilustrados/fotográficos e ao acabamento 3D do anexo;
esse limite permanece explícito na comparação visual.

Na exportação da revisão 3 foi identificado recorte de objetos que combinavam
escala variável e rotação: o canvas do filtro rotate mantinha o tamanho inicial.
O renderizador agora rotaciona em dimensões estáveis antes de ampliar. Um teste
com MP4 real confirma que uma elipse de 40 px ampliada 3x preserva mais de 105 px
de largura, em vez de ficar limitada ao canvas inicial. A versão 4 reexporta
a composição com essa correção. O verificador decodifica todos os 480 quadros
da prova de 16 segundos, verifica silêncio, dimensões, taxa e continuidade.
