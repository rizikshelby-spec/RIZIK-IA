# Etapa 4 — SFT humano: correções, preparação e bloqueios (23/12/2026)

## Resultado executivo

O pipeline de SFT foi corrigido e o corpus humano atual está validado para preparação; porém, não foi iniciado novo ajuste de pesos. A base BACH disponível foi reprovada antes do SFT e os dois SFTs anteriores, já preservados, falharam no benchmark independente de 31 casos. Repetir a mesma base e as mesmas mensagens seria repetir um experimento reprovado.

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

## Resultado da base e dos SFTs anteriores

A base usada nos experimentos foi treinada a partir de 12 obras Gutenberg, com 2.215.296 parâmetros, contexto 220 e SHA-256 49db9a7366b1d8824ffdb7d94a600c1dabeedf30d624a2279b02658518b14007.

Benchmark independente antes do SFT:
- 0/31 casos aprovados;
- 8/83 verificações (9,64%);
- saídas em português sem inteligibilidade suficiente.

Os dois SFTs pareados sobre a mesma base e o mesmo dataset humano foram preservados no artefato 17474672248:
- controle EOS 1.0: 0/31 casos, 7/83 verificações (8,43%);
- peso EOS 4.0: 0/31 casos, 6/83 verificações (7,23%).

O peso EOS 4.0 aumentou a frequência de encerramento (14/31 contra 3/31), mas não melhorou respostas; as losses de validação/teste também ficaram ligeiramente piores. Não repetir EOS tuning como correção principal.

O dataset de treino anterior tem SHA-256 27d04345ed4d2d1821f67374779d92db08ace9c6a3d8205f6bb0e79e547ce903; sua proveniência aponta para o mesmo manifesto OASST, SHA ec9626fdafd579ce1464d583aeca10f2dfe19ad7d27f6444e6edd4184ee94fb3. O fingerprint das mensagens prova que a reclassificação de categorias não constitui dados novos. Por isso, repetir o mesmo SFT seria um treino duplicado sem novo sinal.

## Decisão e condição para executar novo SFT

A lista avaliacao/sft-bases-aprovadas.json está vazia. Nenhuma base atual cumpre os critérios: continuação livre PT-BR aprovada, benchmark-base independente, revisão humana e hash de checkpoint exato. O workflow de SFT ficará manual e fail-closed. O workflow desta etapa prepara o corpus, confere os splits e reexecuta o benchmark de 31 casos nos checkpoints preservados, sem criar ou modificar pesos.

Para liberar o próximo SFT será necessário:
1. uma base de pré-treino nova, com continuação PT-BR legível e coerente;
2. aprovação no benchmark-base de 31 casos e revisão humana;
3. mais diálogos humanos multi-turno autorizados, sem ampliar permissões por inferência;
4. holdouts independentes preservados;
5. autorização explícita e hash de base incluído na allowlist.

Nenhum checkpoint SFT foi promovido. Publicação e ativação continuam bloqueadas.
