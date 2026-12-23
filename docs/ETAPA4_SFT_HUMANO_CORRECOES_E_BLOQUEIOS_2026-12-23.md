# Etapa 4 — SFT humano: correções, preparação e bloqueios (23/12/2026)

## Resultado executivo

O preparo do SFT humano foi validado, mas nenhum novo ajuste de pesos foi iniciado. Os dois SFTs anteriores continuam reprovados no benchmark conversacional de 31 casos. A base pré-SFT continua **não aprovada**, mas seu resultado 0/31 no benchmark de conversa deve ser tratado apenas como diagnóstico: uma base de continuação de texto ainda não foi ajustada para seguir instruções conversacionais.

A aprovação da base deve usar uma avaliação de modelagem de linguagem em texto PT-BR reservado, com o mesmo corpus/split/tokenizer vinculado ao checkpoint, além de revisão humana das continuações. O benchmark de 31 casos fica reservado à candidata conversacional depois do SFT.

## Dados humanos e autorização

Fontes elegíveis: OpenAssistant OASST1 e OASST2, revisões fixadas e registradas como Apache-2.0. O importador só aceita mensagens pt-BR revisadas positivamente, não excluídas, não sintéticas, liberadas para exportação e filtradas por moderação/PII; identificadores individuais são descartados.

O artefato OASST mais recente vem da execução 50897812635, artefato 17480800129. Contém 411 caminhos de conversa (1.038 mensagens elegíveis). Os 779 pares de preferência humana permanecem no arquivo preferencias.jsonl; não são convertidos em diálogo nem incorporados ao SFT. O lote legado BACH-ORIGINAL-001, produzido por IA, continua proibido.

## Divisão sem vazamento

O preparador preserva os componentes inteiros por pergunta, origem, autoria, tarefa e estrutura. A divisão externa anteriormente verificada foi 329 conversas para a trilha SFT, 37 para validação externa e 45 para teste externo. O SFT faz depois divisão interna da parcela 329 em 263 treino, 31 validação e 35 teste.

O fingerprint somente das mensagens humanas na parcela externa de treino é b7a30f1cf4828dbd66d2c93a3c6383a53ef10ba2347a79deadd074dc4bd7dd07. Esse fingerprint foi usado para detectar repetição de sinais de supervisão independentemente dos metadados derivados.

## Correções no preparo e na supervisão

- A classificação temática é recalculada usando apenas mensagens user/prompter; palavras presentes apenas na resposta não podem criar categoria.
- O relatório registra hashes independentes das mensagens em train/validation/test.
- Registra profundidade de diálogo e quantidade de conversas multi-turno.
- Mantém todos os turnos assistant e EOS sob a máscara supervisionada; mensagens do usuário e marcadores não recebem loss.
- A avaliação/teste externo nunca é copiado para a pasta SFT.
- O corpus conversacional continua disjunto do corpus de pré-treino.
- O gate de diversidade continua sem remover nem duplicar exemplos.

O lote contém poucos diálogos multi-turno: na partição de 329 conversas, há 248 conversas com 1 turno de usuário, 76 com 2 e 5 com 3 (81 multi-turno). Isso limita o sinal para continuidade. O SFT supervisiona todos os turnos disponíveis, mas não inventa conversas longas nem duplica exemplos.

## Resultado dos SFTs anteriores

Os dois SFTs pareados sobre a mesma base e o mesmo dataset humano foram preservados:
- controle EOS 1.0: 0/31 casos; 7/83 verificações no relatório histórico;
- peso EOS 4.0: 0/31 casos; 6/83 verificações no relatório histórico.

A reavaliação somente de leitura executada em 23/12/2026 (workflow 51263225993) também encontrou 0/31 nos três checkpoints preservados. O resumo desse artefato informa 7/83 para a base, 7/83 para o controle e 8/83 para o EOS ponderado. Como esses números não coincidem integralmente com os valores históricos acima, eles não devem ser combinados como se fossem a mesma execução. Os relatórios brutos, checkpoint, tokenizer, critérios e hashes devem ser comparados antes de consolidar uma série histórica.

O experimento com peso EOS 4.0 aumentou o encerramento de respostas na execução histórica, mas não produziu uma candidata conversacional aprovada. Não repetir EOS tuning como correção principal.

O dataset anterior tem fingerprint das mensagens humanas b7a30f1cf4828dbd66d2c93a3c6383a53ef10ba2347a79deadd074dc4bd7dd07. A reclassificação de categorias não constitui dados novos. Repetir o mesmo SFT seria repetir o experimento sem novo sinal de supervisão.

## Separação correta dos gates

### Antes do SFT — base de linguagem

A base deve ser avaliada como modelo de continuação, não como assistente:
1. loss e bits por byte em validação/teste que não entraram no treino;
2. tokenizer round-trip PT-BR, incluindo acentos, pontuação, números e quebras de linha;
3. continuações livres geradas de prefixos do split de teste reservado;
4. revisão humana de ortografia, gramática, validade lexical, repetição, coerência e continuidade;
5. hashes do corpus, split, tokenizer e checkpoint vinculados ao relatório.

O script de continuação presente na trilha de pré-treino PR #138/#140 declara expressamente que mede continuação de linguagem-base, não instruction-following nem conversa pós-SFT. O primeiro piloto dessa trilha concluiu o treino e a verificação de paridade ONNX, mas a etapa de continuação parou por erro de importação (`ModuleNotFoundError: motor_generativo`). A correção de importação foi adicionada à trilha PR #140 e possui teste de execução fora da raiz do repositório; ainda é necessário executar novamente a avaliação e preencher a revisão humana. A auditoria de diversidade aprovada no PR #140 não substitui essa avaliação nem adiciona novos textos por si só.

### Depois do SFT — candidata conversacional

A candidata final deve responder ao benchmark fixo BACH-HUMAN-PT-v1:
- 31 casos e 83 verificações determinísticas;
- gate automático conforme `avaliacao/criterios.json`;
- respostas brutas preservadas;
- revisão humana cega, com rubrica de 0 a 4;
- checkpoint e tokenizer identificados por hash exato.

Os 31 casos, os critérios e os gabaritos permanecem exclusivamente em avaliação. Não podem ser copiados para pré-treino, SFT, RAG ou geração de dados sintéticos.

## Situação e próxima sequência

- 411 conversas humanas foram preparadas; 329 treino, 37 validação externa e 45 teste externo.
- A auditoria de diversidade lexical passou, mas declara que não avalia qualidade semântica.
- Há 81 conversas multi-turno no lote atual; ampliar esse tipo de dado exige novas fontes humanas autorizadas, não duplicação.
- Nenhuma base está aprovada; nenhuma nova execução de SFT deve começar.
- O benchmark final de 31 casos continua intacto e reservado à candidata pós-SFT.

Próxima sequência: concluir a avaliação de continuação no checkpoint/corpus correspondentes; fazer a revisão humana das amostras; expandir textos PT-BR autorizados e diversos com o gate de escala; expandir diálogos humanos multi-turno; somente depois treinar um novo SFT em base aprovada e reavaliar nos 31 casos. Nenhum checkpoint foi promovido, ativado ou publicado nesta etapa.
