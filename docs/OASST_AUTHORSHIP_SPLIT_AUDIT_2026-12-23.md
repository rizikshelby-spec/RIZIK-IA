# OASST PT-BR — auditoria real de autoria e holdouts (23/12/2026)

## Resultado da execução

A importação completa do OASST1 + OASST2 foi concluída e o artefato bruto candidato foi preservado em quarentena.

- 224.012 registros lidos.
- 411 caminhos de conversa elegíveis.
- 1.038 mensagens elegíveis.
- 779 pares de preferência com sinal humano de rank.
- 433 árvores com caminhos exportáveis após filtros e seleção de respostas.
- 101 autores únicos de respostas assistant nos caminhos exportados.
- 196 autores de mensagens prompter excluídos da identidade de autoria do split.
- 5 componentes de autoria após agrupar todos os autores das respostas assistant supervisionadas.
- Distribuição dos componentes: 425 árvores em um componente e quatro componentes com 2 árvores cada.
- IDs brutos de participantes não são exportados; o artefato mantém somente identificadores opacos.

A seleção por rank foi mantida: apenas respostas assistant elegíveis entram nos caminhos; respostas rejected continuam apenas no arquivo separado de preferências e não são copiadas para o SFT.

## Decisão sobre os holdouts

A regra de isolamento está correta em impedir que o mesmo autor de respostas assistant apareça em treino, validação e teste. O grafo real mostra, contudo, uma concentração severa: um componente liga 425 das 433 árvores.

Com apenas cinco componentes e quatro deles contendo duas árvores, não há como formar treino, validação e teste com ao menos 25 conversas independentes em cada holdout sem dividir a autoria entre conjuntos. A execução da preparação falhou ao validar a partição SFT resultante, que ficou abaixo do mínimo estrutural de conversas válidas.

**Não dividir o componente grande artificialmente e não reduzir o gate para forçar aprovação.** O resultado é um bloqueio de diversidade/holdout, não uma autorização para treinar.

## Limites do conjunto humano

OASST oferece 411 caminhos, mas o número de mensagens e pares não equivale ao número de conversas novas e independentes. A deduplicação offline anterior estimou 146 pares pergunta/resposta potencialmente novos; o valor definitivo deve vir de uma preparação aprovada com hashes e famílias.

A PR de intake de contribuições humanas registra, nesta etapa, zero novas conversas recebidas e zero consentimentos verificáveis. Portanto, ainda não existe uma segunda fonte de diálogos multturn humanos apta a preencher o holdout sem cruzar autores.

## Bloqueio separado do pré-treinamento

O orçamento BPE v2 do corpus autorizado atual registra 1.676.586 tokens no treino para 2.215.296 parâmetros, ou 0,756823 token/parâmetro. O piso operacional do projeto é 20 tokens/parâmetro (44.305.920 tokens). A base atual representa cerca de 3,784% desse piso e não libera um novo SFT.

Common Voice 26.0 PT-BR é uma fonte CC0-1.0 útil para sentenças curtas e diversidade ortográfica, mas não é diálogo: só pode contribuir para pré-treinamento textual após download legítimo, verificação do manifesto/hash e extração exclusiva do campo `sentence`, sem áudio nem metadados de falantes. Pirá permanece em quarentena até revisão das condições de direitos dos textos subjacentes, autoria e elegibilidade item a item.

## Estado seguro

- Nenhum pré-treino ou SFT foi iniciado nesta execução.
- Nenhum peso, checkpoint, tokenizer ou ONNX foi alterado.
- O lote legado gerado por IA permanece bloqueado.
- Os 31 casos congelados não foram usados em importação, desenvolvimento, treino, geração de exemplos ou divisão de dados.
- Nenhuma versão experimental foi publicada ou aprovada.

## Próximas condições necessárias

1. Obter conversas originais multturn de novos autores humanos, com consentimento verificável de todos os participantes e revisão independente de qualidade, direitos, escopo comercial/checkpoint e privacidade.
2. Aumentar a base linguística com documentos cuja licença e proveniência estejam verificadas por item; medir tokens BPE reais e diversidade por autor antes de treinar.
3. Refazer o split por famílias e comprovar pelo menos 25 conversas independentes em validação e 25 em teste, sem autores, perguntas ou famílias cruzados.
4. Executar novamente o preflight real. Só um resultado aprovado libera o SFT controlado.
5. Depois do SFT, executar a avaliação independente dos 31 casos, sem revelar gabaritos ao processo de desenvolvimento.
