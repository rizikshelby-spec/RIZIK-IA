# Auditoria técnica da BACH — 13 de dezembro de 2026

## Resultado verificado

- O modelo-base BACHGPT é um Transformer causal próprio com 957.184 parâmetros, vocabulário BPE de 1.024 tokens e contexto de 256 tokens. O manifesto registra 15 documentos no pré-treino (11 treino, 2 validação e 2 teste), com perda de teste aproximada de 4,94.
- O ajuste conversacional também tem 957.184 parâmetros. O manifesto registra 232 exemplos, divididos em 186 treino, 23 validação e 23 teste. A melhor perda de validação foi aproximadamente 4,215 e a perda de teste aproximadamente 4,039.
- A exportação ONNX passou na comparação numérica contra PyTorch, incluindo cache KV. Isso valida a conversão do artefato, não a qualidade das respostas.
- O benchmark disponível tem 20 casos. As respostas foram geradas, mas nenhuma recebeu nota humana. A leitura direta das saídas mostrou texto incoerente em perguntas de português, matemática, instruções e programação.
- Com os critérios determinísticos versionados nesta auditoria, o benchmark disponível atingiu 4 de 55 verificações (7,27%) e 0 de 20 casos completos. O gate reprova o candidato.

## Causa de integração encontrada

O fluxo principal chama `BACHCognition.respond`, mas o orquestrador carregava `artifacts/bach-core/`. Esse diretório contém o pré-treino, não o ajuste conversacional. O próprio orquestrador rejeita corretamente um manifesto sem o objetivo de ajuste supervisionado; por isso a geração própria ficava indisponível e o fluxo seguia para módulos de contingência.

A integração foi corrigida para usar exclusivamente `artifacts/bach-chat/`. O runtime só aceita o modelo se a exportação estiver verificada, o gate automático passar e a revisão humana estiver aprovada.

## Proteções adicionadas

1. Critérios automáticos determinísticos, sem usar outro modelo como juiz.
2. Testes unitários para o avaliador, respostas corretas conhecidas, respostas sem sentido, regex inválida e ausência de checkpoint.
3. Benchmark vinculado ao SHA-256 do ONNX para impedir que a aprovação de um arquivo libere outro arquivo diferente.
4. Publicação separada do pré-treino: o modelo-base não é mais promovido como cérebro conversacional.
5. Aprovação humana explícita, preenchida em `avaliacao/aprovacao.json`, antes da publicação em `artifacts/bach-chat/`.
6. Teste de navegador atualizado para aceitar a ausência de um candidato aprovado, sem forçar o modelo-base a responder.

O gate automático é um filtro inicial e pode ter falsos positivos ou negativos. Não representa uma nota de inteligência e não substitui revisão humana de correção, segurança, fontes e comportamento.

## Limitações que ainda precisam ser resolvidas

- 957 mil parâmetros e 232 exemplos conversacionais não fornecem base suficiente para prometer capacidade geral comparável a modelos de grande porte.
- O corpus conversacional existente é experimental e ainda precisa de curadoria humana, validação de qualidade, diversidade e conferência de licenças.
- O benchmark atual é pequeno; deve crescer com casos independentes, casos difíceis, diálogos longos e avaliações reais no iPhone.
- Não se deve aumentar o tamanho do Transformer nem continuar repetindo épocas sem antes melhorar os dados e medir generalização. A perda de treino caiu, mas a validação começou a piorar após seu melhor ponto, sinal compatível com sobreajuste.
- Áudio, visão, programação, pesquisa e memória exigem testes próprios. Um módulo presente no código não significa, por si só, capacidade validada.


## Auditoria adicional do corpus e da recuperação

- O arquivo conversacional contém 232 linhas; a inspeção encontrou 232 perguntas e 232 respostas textualmente únicas, sem duplicatas exatas. Isso não elimina paráfrases repetidas nem confirma diversidade semântica.
- Nenhuma das 232 linhas contém um campo de categoria/área. Portanto, ainda não é possível medir balanceamento por domínio nem fazer uma divisão estratificada confiável.
- O manifesto identifica uma única origem: conteúdo original gerado por IA nesta sessão. Permite treino experimental, bloqueia uso comercial e marca revisão jurídica e de qualidade humana como pendente. Não tratar este conjunto como material comercialmente liberado.
- O benchmark de recuperação RAG publicado teve 7 de 7 fontes esperadas no top 5, com MRR 1,0. O próprio relatório define que isso mede recuperação da fonte esperada, não correção da resposta gerada.
- A conclusão é manter separados três critérios: procedência/licença do conteúdo, qualidade dos exemplos de treino e qualidade da resposta final. Passar em um deles não valida os outros.

## Próximas prioridades

1. Curar exemplos conversacionais escritos/revisados por humanos, com origem e licença registradas, sem colocar os casos de benchmark no treino.
2. Expandir o benchmark com perguntas novas e respostas de referência objetivas onde possível; revisão humana cega para respostas abertas.
3. Medir qualidade por categoria, comportamento multi-turno, latência, uso de memória e confiabilidade das fontes.
4. Só então decidir arquitetura, quantidade de parâmetros, janela de contexto e orçamento de treino compatíveis com os dados e o hardware disponíveis.
5. Repetir os testes do site em navegador móvel e no Safari do iPhone antes de liberar novos módulos.

**Estado desta auditoria:** código de integração e fluxo de avaliação preparados; o candidato conversacional atual permanece reprovado e não deve ser publicado como modelo principal.
