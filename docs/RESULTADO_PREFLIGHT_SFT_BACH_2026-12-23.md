# BACH — resultado do gate de dados e prontidão SFT (23/12/2026)

## Decisão

**SFT bloqueado.** A preparação OASST foi executada com dados reais e permissões registradas, mas o split por autoria não produziu holdouts independentes com volume suficiente. Nenhum SFT, pré-treino, benchmark de 31 casos ou alteração de checkpoint foi iniciado por esta execução.

## Execução real

- GitHub Actions run: https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/51277874786
- Resultado: a etapa de preparação SFT terminou com bloqueio fail-closed.
- O pacote candidato OASST foi preservado em artefato separado antes da preparação.
- Fonte: OASST1 e OASST2, revisões imutáveis e licença Apache-2.0, com autorização de treinamento registrada especificamente para essas revisões.

## Medidas da importação OASST

- 224.012 linhas lidas nas duas exportações.
- 411 caminhos de conversa PT-BR elegíveis.
- 1.038 mensagens elegíveis.
- 724 pares de preferência com rank humano explícito.
- 105 respostas escolhidas adicionais foram incorporadas à preparação em uma execução anterior, após deduplicação; respostas rejeitadas permaneceram fora do SFT.
- 92 autores de respostas assistant identificados; IDs brutos não foram exportados.
- 196 autores de prompts foram excluídos do agrupamento de autoria do alvo supervisionado.

## Bloqueio de autoria e holdouts

A análise encontrou 408 árvores elegíveis e 10 componentes conectados de autoria. A distribuição dos componentes por número de árvores foi:

- 386 árvores em um componente;
- 6 árvores em outro componente;
- 2 árvores em cada um dos oito componentes restantes.

O componente maior concentra 94,6% das árvores elegíveis. A divisão conservadora não pode distribuir aleatoriamente essas famílias sem cruzar autores entre treino e avaliação.

A preparação tentou formar os conjuntos externos e obteve apenas:
- validação: 2 exemplos;
- teste: 1 exemplo.

O gate atual exige no mínimo 26 exemplos em cada holdout (5% de 516, arredondado para cima, com piso de 5). A preparação foi interrompida antes de gravar um pacote SFT pronto. Não se reduziu o limite nem se dividiu artificialmente um componente de autoria.

## Gate de escala do modelo-base

A auditoria de pré-treinamento registrada para o modelo-base atual informa:
- 2.215.296 parâmetros;
- 1.676.586 tokens BPE no treino;
- 0,756823 tokens de treino por parâmetro.

O piso operacional configurado no projeto é 20 tokens por parâmetro, ou 44.305.920 tokens BPE de treino para esse tamanho de modelo. O corpus precisa ser ampliado e diversificado; repetir textos ou apenas aumentar os passos não resolve a insuficiência. Essa proporção é uma política interna de escala, não uma garantia universal de qualidade.

O SFT preflight adicional exige pelo menos 500 conversas no treino interno, 500.000 tokens-alvo assistant, cinco categorias, duas fontes autorizadas, hashes exatos, ausência de vazamento e uma base que passe o gate de escala. O resultado disponível não comprova esses mínimos.

## Proteções preservadas

- O lote legado gerado por IA continua bloqueado.
- OASST permanece reservado a SFT e não deve ser reciclado para pré-treinamento.
- Fontes ainda em quarentena permanecem com permissões falsas.
- Os 31 casos de avaliação não entram em treino, geração de exemplos, RAG ou ajuste de respostas.
- Nenhum arquivo de caso/gabarito do benchmark foi alterado nesta etapa.
- Nenhum SFT ou treinamento de preferência foi iniciado.
- Checkpoints, ONNX e pesos existentes foram preservados; nenhum candidato foi promovido ou publicado.

## Próximas condições necessárias

1. Aumentar o número de diálogos humanos originais e independentes, com consentimento verificável de todos os participantes, privacidade revisada e autorização para treinamento comercial e distribuição de checkpoints.
2. Ampliar o corpus de pré-treinamento com textos de proveniência/licença item a item comprovadas, em quantidade e diversidade suficientes para passar o gate de escala.
3. Reprocessar as famílias antes do split; exigir holdouts com pelo menos 26 exemplos por conjunto e autores/origens/tarefas/estruturas disjuntos.
4. Executar o script de prontidão com os artefatos exatos e revisar o relatório completo. O SFT só pode ser iniciado pelo workflow manual, com autorização explícita e IDs escolhidos para a nova base e o pacote conversacional.
5. Depois do SFT, exportar e verificar ONNX, inspecionar respostas e executar os 31 casos congelados uma vez, de forma independente. Não ajustar prompts, limiares, dados ou pesos com base nas respostas específicas desses 31 casos. A aprovação final exige revisão humana do hash exato do candidato.

**Estado final desta execução:** importação humana preservada; preflight de preparação bloqueado por autoria/holdouts; escala de base insuficiente; SFT não executado; benchmark 31 casos não executado; aprovação/publicação não concedidas.
