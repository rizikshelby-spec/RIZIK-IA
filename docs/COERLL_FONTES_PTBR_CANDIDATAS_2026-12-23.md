# Fontes humanas PT-BR do COERLL — candidatos em quarentena

Data da triagem: 23/12/2026.

**Decisão:** nenhuma destas três fontes está liberada para treinamento nesta revisão. As páginas institucionais do COERLL listam licença CC BY, mas é necessário conferir o escopo da licença e os direitos da transcrição em cada item, registrar atribuição e hash e revisar amostras antes de alterar qualquer permissão. Todos os candidatos permanecem com `training_permission=false`, `commercial_use_allowed=false` e `legal_reviewed=false`.

## 1. Conversa Brasileira

- Página: https://cob.coerll.utexas.edu/brazilpod/cob/
- Catálogo institucional: https://coerll.utexas.edu/coerll/oer/conversa-brasileira/
- Indicação pública: 35 conversas em vídeo entre duas pessoas, com transcrições; a página descreve encenações de situações que não são diálogos roteirizados e ilustra alternância de turnos, reformulações e pedidos de esclarecimento.
- Autoria/atribuição a preservar: Orlando Kelm e COERLL, conforme a ficha institucional.
- Uso candidato: texto conversacional PT-BR para pré-treino linguístico, somente após auditoria item a item.
- Não fazer: transformar falas de dois participantes em papéis `user` e `assistant` por conveniência. O material não comprova que um participante escreveu respostas no papel de assistente de uma IA. Excluir traduções inglesas, explicações didáticas, notas e comentários que não tenham licença confirmada.

## 2. Língua da Gente

- Página: https://linguadagente.coerll.utexas.edu/
- Catálogo institucional: https://coerll.utexas.edu/coerll/oer/lingua-da-gente/
- Indicação pública: série de podcasts/diálogos curtos sobre situações cotidianas, com tradução linha a linha e análise.
- Autoria/atribuição a preservar: Orlando Kelm e COERLL, segundo a descrição institucional do projeto.
- Uso candidato: somente falas portuguesas em texto, depois de fixar a versão/episódios, confirmar a licença das transcrições, guardar URLs e hashes e remover tradução e comentário didático.
- Famílias: não contar episódios como autores independentes; a série é uma família de autoria comum, salvo prova documental em contrário.
- Não fazer: tratar traduções, comentários ou explicações como texto original; não converter diálogos pessoa-pessoa em SFT `user`/`assistant` sem autorização e autoria adequadas.

## 3. Portuguese Communication Exercises

- Página: https://coerll.utexas.edu/coerll/oer/portuguese-communication-exercises/
- Catálogo institucional: https://coerll.utexas.edu/coerll/materials/language/portuguese/
- Indicação pública: cerca de 350 clipes com transcrições em português e traduções inglesas; inclui falantes do Brasil e de Portugal e vários temas.
- Créditos a preservar: Orlando Kelm e os créditos de transcrição/revisão indicados nos PDFs institucionais, inclusive Valdo Oliveira e Michelle Schreiner Lima, quando aplicáveis ao item.
- Uso candidato: texto de fala PT-BR para pré-treino linguístico apenas nos clipes com origem brasileira explicitamente identificada.
- Não classificar como diálogo multi-turno nem como SFT. Excluir tradução inglesa, material pedagógico/editorial, clipes de Portugal quando o alvo for PT-BR e itens sem crédito/licença identificáveis.



## Atualização de revisão de conteúdo — amostra documental (23/12/2026)

Foi inspecionada visualmente e textualmente uma amostra oficial do PDF `cob_35.pdf`, vinculada à lição “Studio 2: Behind The Scenes — Eu também acho” (páginas impressas 344–352). A inspeção confirmou que o PDF não contém apenas fala portuguesa limpa:

- o bloco “Dialog” alterna falas em português e traduções em inglês;
- há explicações e comentários metalinguísticos de Orlando Kelm e da equipe;
- as páginas de “Usage Notes” incluem letra de música de terceiro (Jorge Ben Jor), identificada na própria nota;
- a cópia contém indicação CC BY em páginas do material, mas esse selo não libera automaticamente a letra de música incorporada nem transforma todos os blocos em fala original elegível.

**Decisão de ingestão:** não importar PDFs brutos nem o áudio/vídeo. Em eventual pipeline textual, manter somente turnos efetivamente falados em português pelos participantes identificados no trecho e depois de revisão humana; retirar traduções, análises, notas, comentários, legendas, letras/músicas e qualquer conteúdo de terceiros sem licença própria compatível. Se uma letra ou citação protegida aparecer dentro do próprio diálogo, excluir o segmento ou a lição conforme decisão humana documentada. Não tratar nomes de participantes como autorização nem criar papéis user/assistant.

**Limite da amostra:** o exemplar foi inspecionado via visualização documental; o arquivo binário local e seu SHA-256 oficial ainda não foram recebidos. A amostra não constitui revisão completa dos 35 PDFs nem aprovação da coleção. A licença institucional CC-BY é um sinal para triagem, não autorização automática de cada transcrição, gravação, tradução ou elemento de terceiro.

Fonte amostrada: https://cob.coerll.utexas.edu/brazilpod/cob/wp-content/uploads/cob_35.pdf

## Revisão obrigatória antes de qualquer uso

1. Fixar o item, versão, transcrição e URL; registrar SHA-256, autores/créditos, licença/atribuição e data de aquisição.
2. Conferir a licença exibida no item e se ela cobre especificamente o texto/transcrição e o uso comercial pretendido. A indicação CC BY no catálogo institucional é evidência para triagem, não aprovação automática de todo conteúdo incorporado.
3. Excluir traduções, notas, material de terceiros e conteúdo sem titular/licença identificáveis.
4. Revisar amostras para confirmar português brasileiro, qualidade, duplicações e ausência de dados pessoais.
5. Manter cada obra/episódio e sua família de autoria íntegros nos splits. Não inventar autores distintos nem separar uma mesma autoria entre treino e holdout.
6. Não usar nenhuma destas fontes em SFT de assistente sem prova específica de autoria, papel e autorização para treinamento supervisionado.

**Estado técnico:** documentação de candidatos. Nenhum arquivo de áudio/vídeo/transcrição foi baixado ou adicionado ao corpus. Nenhum dado foi promovido, nenhum treinamento foi iniciado e nenhum checkpoint foi alterado.
