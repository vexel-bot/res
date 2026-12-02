# Biblioteca: arquivos, pastas e criações dos Studios

Na **Biblioteca**, uma única grade reúne pastas, uploads e criações dos Studios.
As exportações e gerações aparecem pelo arquivo que já está salvo. Não há uma
segunda cópia, upload adicional ou cobrança por catalogar. O catálogo inclui
entregas anteriores com origem reconhecida no Studio. Pré-renders técnicos
ficam fora. Candidatos privados de aparência e apresentador
vinculados a um projeto aparecem só para quem pediu a geração, e a reprodução
continua no fluxo original de revisão do projeto.

- O cartão mostra uma miniatura e abre prévia, download e edição de detalhes.
  Título e legenda opcional são dados da Biblioteca: não modificam o original.
- **Editar projeto** reabre o documento original no editor correspondente, na
  revisão atual. Uma nova exportação é outro arquivo; não altera a anterior.
- Em projetos com camadas, textos, formas e mídias continuam separados e podem
  ser arrastados diretamente na prévia pausada, ou ajustados no inspetor.
  Um MP4 ou imagem gerada como peça única pode ser inserido como mídia, mas os
  elementos já incorporados ao arquivo não viram camadas independentes.
- Candidatos assinalados para revisão apontam para o fluxo de revisão existente.
- **Criar pasta** organiza o contexto atual. Selecione a pasta nos detalhes de
  um arquivo ou faça upload dentro dela. **Sem pasta** devolve o item à raiz.
  Novos uploads usam o armazenamento do servidor (até 20 MB por arquivo).
- No computador, arraste um cartão sobre uma pasta para movê-lo. De dentro de
  uma pasta, solte no botão **Biblioteca** para voltar o arquivo à raiz. Também
  é possível arrastar arquivos do computador para a grade ou para uma pasta.

A migração `0028_studio_library_folders` cria apenas as tabelas de organização.
O ambiente local cria essas tabelas na inicialização, sem regravar o acervo.
As rotas de mídia verificam sessão, módulo e escopo do cliente. O fluxo não
altera provedores de geração, cotas, projetos ou permissões de publicação.
