# Primeira exibição · Startups e Volta

O objetivo é descobrir o que uma pessoa consegue explicar após a primeira exibição e qual elemento do corte sustentou a conclusão. A unidade de análise é a resposta por corte. O protocolo usa os três MP4 existentes, completos, com a mixagem original.

## Condução

1. Extraia o pacote local e abra `primeira-exibicao.html` no Chrome, com a pasta `media` ao lado. Confirme o áudio antes de entregar a tela. Convide pessoas do perfil do conteúdo que ainda não tenham visto as versões. Use os códigos de ordem sem associá-los ao nome de ninguém.
2. Alterne os códigos 01, 02, 03 e 04 conforme as pessoas entram. Cada pessoa vê uma única versão de Startups e também vê Volta. Os códigos alternam a ordem dos vídeos dentro de cada versão. A primeira rodada pode começar com três pessoas por código, como amostra de diagnóstico. O arquivo exportado inclui um identificador próprio para distinguir sessões do mesmo código.
3. Entregue a tela sem contar o tema, a tese nem qual versão veio primeiro. A página coleta o relato espontâneo antes de mostrar as perguntas de aprofundamento. O participante pode pausar se precisar. Registre interrupções externas junto do código, em nota de coleta separada.
4. Recolha o JSON ao final. Use as respostas com `mode: participante` e `seenBefore: no` na primeira leitura. Apresente respostas com familiaridade incerta ou interrupção em separado. Uma resposta com “não sei” é válida. Guarde o arquivo original sem reescrever a fala.

## Preparar a leitura

Reúna os JSON exportados em uma pasta exclusiva. Execute `python benchmarks/studios/editing/consolidar_primeira_exibicao.py pasta-de-respostas pasta-de-analise` a partir do repositório, com as pastas fora do Git.

- `coleta.json` mostra as contagens por corte, familiaridade, ordem de sessão e versão do questionário. Uma reexportação idêntica conta uma vez. Ensaios técnicos são excluídos.
- `leitura-cega.json` guarda o relato espontâneo e um identificador, sem revelar qual corte a pessoa viu. É a entrada da primeira classificação editorial.
- `equipe.json` permite ligar os identificadores ao corte e consultar o relato completo, a evidência e as pausas após a leitura cega.

As contagens descrevem a amostra disponível. Marque interrupções externas antes de fechar os denominadores e aplique os critérios editoriais às respostas coletadas.

## Mapa da equipe

| Código | Ordem | Arquivos |
|---|---|---|
| 01 | Startups inicial, Volta | `x1.mp4`, `x3.mp4` |
| 02 | Volta, Startups releitura | `x3.mp4`, `x2.mp4` |
| 03 | Startups releitura, Volta | `x2.mp4`, `x3.mp4` |
| 04 | Volta, Startups inicial | `x3.mp4`, `x1.mp4` |

## Como interpretar

Primeiro leia `spontaneous`, sem abrir `detail` ou `evidence`. Se possível, entregue as respostas sem o código do corte a uma segunda pessoa para classificação independente. Depois leia as respostas de detalhe e anote as diferenças. Use três estados por critério. **Completo** quando a ideia aparece com o sentido esperado. **Parcial** quando há um elemento correto sem a relação que o torna explicativo. **Ausente ou contraditório** quando falta a ideia ou o participante afirma outra. Preserve uma frase curta do participante que justifique o registro.

Marque **inconclusivo** quando a pessoa interpreta a pergunta de outra forma ou só diz que entendeu, sem descrever o que entendeu. Registre gosto pela imagem ou pelo som à parte. O questionário 2 explicita que a pergunta de detalhe é sobre a situação dentro do vídeo. A pergunta espontânea permanece igual. Considere essa diferença ao comparar respostas de detalhe entre versões do questionário.

| Critério | Evidência de compreensão completa | O que ajuda a diagnosticar |
|---|---|---|
| Startups · Tema espontâneo | Explica que o negócio aprende ao testar, observar o resultado e ajustar o próximo passo. Pode usar uma formulação própria. | Alguém pode contar a história da oferta sem reconhecer o ciclo de aprendizado. |
| Startups · Resultado | Percebe que a segunda tentativa teve mais compras em uma base comparável. Registre a precisão espontânea de 3 e 14 em 20 à parte. | Diferencia a compreensão da comparação da lembrança dos números. |
| Startups · Causa | Identifica as condições lembradas, como preço e entrega, e deixa em aberto qual provocou a melhora. Marque cada condição e incerteza separadamente. | Uma resposta pode notar a melhora e atribuí-la com certeza a um fator que o teste não isolou. |
| Volta · O que voltou | Explica que o orçamento faltava e que a pessoa encontrou ou recuperou a versão com o conteúdo. | Distingue recuperar o orçamento de abrir um histórico genérico. |
| Volta · Prova visual | Cita o campo vazio e preenchido ou um sinal visual que sustente o retorno, como a pilha com a versão certa destacada. Registre se viu apenas a opção “Restaurar esta versão”. | O quadro dos 28 s mostra conteúdo recuperável. O retorno da pilha perto de 33 s ajuda a inferir a conclusão da ação. |

Para Startups, confira as evidências no inicial entre 12–24 s e na releitura aos 15,50 s, 17,50 s e 18,50 s. Para Volta, use 11–14 s, perto de 28 s e perto de 33 s. A fala espontânea pode apontar outro quadro útil. Confira esse quadro antes de rejeitar a justificativa.

## Quadro para a síntese

| Corte | Respostas válidas | Tema ou recuperação completos | Prova citada | Inferência que mais se perdeu |
|---|---:|---:|---:|---|
| Startups inicial | | | | |
| Startups releitura | | | | |
| Volta | | | | |

Apresente contagens e denominadores por versão. Em Startups, registre separadamente quantos viram a melhora, quantos lembraram preço e entrega e quantos evitaram atribuir uma causa certa. Em Volta, separe campo recuperável de confirmação de restauração. Use a amostra para priorizar uma revisão editorial com base nas respostas. A avaliação de retenção ou conversão pede outros dados.

Para checagem técnica, abra a página com `?ensaio=1`. Esse modo grava `ensaio_tecnico` no JSON e permite excluir as respostas usadas para verificar o formulário.
