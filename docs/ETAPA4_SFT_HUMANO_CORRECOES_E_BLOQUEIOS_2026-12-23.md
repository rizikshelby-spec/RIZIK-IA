# Etapa 4 — SFT humano: correções, preparação e bloqueios (23/12/2026)

## Resultado executivo

O pipeline de SFT e a preparação humana ampliada foram executados com sucesso, mas nenhum novo peso foi promovido. Os dois SFTs anteriores continuam reprovados no benchmark conversacional de 31 casos. A base pré-SFT continua **não aprovada**, mas 0/31 no teste conversacional antes do SFT é apenas diagnóstico: uma base de continuação de texto ainda não foi ajustada para seguir instruções de conversa.

A base deve passar por avaliação de modelagem de linguagem em texto PT-BR reservado, com corpus/split/tokenizer vinculados ao checkpoint e revisão humana das continuações. O benchmark de 31 casos é o gate final do assistente pós-SFT.

## Dados humanos e autorização

Fontes elegíveis: OpenAssistant OASST1 e OASST2, revisões fixadas e registradas como Apache-2.0. O importador só aceita mensagens pt-BR revisadas positivamente, não excluídas, não sintéticas, liberadas para exportação e filtradas por moderação/PII; identificadores individuais são descartados.

O artefato OASST vem da execução 50897812635, artefato 17480800129. Contém 411 caminhos de conversa (1.038 mensagens elegíveis) e 779 pares de preferência humana. O preparador converte somente a resposta escolhida por ranking humano em exemplos user/assistant: 306 trocas preferidas adicionadas, 345 descartadas porque a troca já existia e 128 por duplicação entre pares. Nenhuma resposta rejeitada foi usada. O lote legado BACH-ORIGINAL-001, produzido por IA, continua proibido.

## Divisão sem vazamento

Depois de incluir as respostas preferidas e agrupar famílias conectadas, a divisão externa foi de 572 conversas/exemplos para treino, 82 para validação externa e 63 para teste externo (717 no total). A divisão interna do treinador ainda reparte a parcela de treino por pergunta e pelas quatro famílias antes de otimizar pesos.

O fingerprint das mensagens de treino é ac234e5c7c564720cd9dbb7204c1c0106479fa92008c33e55cdc2a0c25cadc83. O arquivo de preferências tem SHA-256 238f11e2f94ca5673cc50823e7d5f13fc3cc5d6a3059422395687c39a68906ca.

## Correções no preparo e na supervisão

- A classificação temática é recalculada usando apenas mensagens user/prompter; palavras presentes apenas na resposta não podem criar categoria.
- O relatório registra hashes independentes das mensagens em train/validation/test.
- Registra profundidade de diálogo e quantidade de conversas multi-turno.
- Mantém todos os turnos assistant e EOS sob a máscara supervisionada; mensagens do usuário e marcadores não recebem loss.
- A avaliação/teste externo nunca é copiado para a pasta SFT.
- O corpus conversacional continua disjunto do corpus de pré-treino.
- O gate de diversidade continua sem remover nem duplicar exemplos.

O conjunto externo de treino contém 486 conversas com 1 turno de usuário, 80 com 2 e 6 com 3 (86 multi-turno). As 306 respostas preferidas adicionadas são exemplos de um turno; aumentam o sinal de resposta/instrução, mas não resolvem por si só a escassez de diálogos longos para continuidade. O SFT supervisiona todos os turnos existentes, sem inventar diálogos nem duplicar trocas.

## Ampliação de supervisão humana — execução 51264360885

A preparação foi executada com sucesso antes de qualquer ajuste de pesos:
- 717 conversas/exemplos preparados;
- 572 treino externo, 82 validação externa e 63 teste externo;
- 306 respostas preferidas por ranking humano adicionadas;
- 0 respostas rejeitadas usadas;
- 86 conversas multi-turno no treino externo;
- auditoria de diversidade aprovada;
- pré-treino e SFT mantidos em trilhas distintas.

Categorias das respostas no treino externo: diálogo geral 382, tecnologia 51, ciências 41, escrita 61, jogos 33, matemática 34 e programação 62. O fingerprint das mensagens de treino é ac234e5c7c564720cd9dbb7204c1c0106479fa92008c33e55cdc2a0c25cadc83.

A mesma execução repetiu o benchmark nos três modelos preservados: base pré-SFT 0/31 (7/83 verificações), SFT EOS controle 0/31 (7/83) e SFT EOS ponderado 0/31 (8/83). Os três continuam sem aprovação conversacional. O resultado da base, entretanto, não deve ser usado como gate pré-SFT; é apenas diagnóstico de conversa.

Dois verificadores determinísticos estão sendo usados: (1) quality gate Python para os contratos objetivos dos 31 casos; (2) auditor JS de texto para resposta vazia, sinais de encoding/idioma, repetição e colapso de caracteres. Eles não são dois modelos de IA nem juízes semânticos. Os relatórios do auditor secundário ainda precisam ser concluídos e conferidos; revisão humana continua obrigatória.

## Resultado dos SFTs anteriores e reconciliação de métricas

A base usada nos experimentos foi treinada a partir de 12 obras Gutenberg, com 2.215.296 parâmetros, contexto 220, 10 obras de treino e 3.462.230 bytes de texto de treino. O checkpoint SHA-256 é 49db9a7366b1d8824ffdb7d94a600c1dabeedf30d624a2279b02658518b14007.

O resultado 0/31 pré-SFT foi obtido pelo runner de conversa com o formato `Usuário: ... BACH:`. Como esse modelo ainda não foi ajustado para conversa, esse resultado não prova falha de modelagem de linguagem-base. A aprovação pré-SFT depende de continuações livres de texto reservado, loss/bits por byte, tokenizer round-trip e revisão humana.

Os dois SFTs pareados anteriores foram:
- controle EOS 1.0: 0/31 casos, 7/83 verificações no relatório histórico;
- peso EOS 4.0: 0/31 casos, 6/83 verificações no relatório histórico.

O peso EOS 4.0 aumentou a frequência de encerramento na execução histórica, mas não melhorou a qualidade das respostas. Não repetir EOS tuning como correção principal.

Há uma divergência entre relatórios históricos e a execução read-only 51264360885. O documento/allowlist anterior registrava base 8/83, controle 7/83 e ponderado 6/83; a reavaliação mais recente registrou base 7/83, controle 7/83 e ponderado 8/83. Preservar os relatórios brutos separados e reconciliar hashes/configuração/critério antes de consolidar a série; não misturar os números.

O fingerprint do dataset usado nos SFTs anteriores era b7a30f1cf4828dbd66d2c93a3c6383a53ef10ba2347a79deadd074dc4bd7dd07. A nova preparação com respostas preferidas tem fingerprint diferente (ac234e5c7c564720cd9dbb7204c1c0106479fa92008c33e55cdc2a0c25cadc83) e ainda não deve ser confundida com os SFTs anteriores.

## Separação correta dos gates

### Antes do SFT — base de linguagem

A base deve ser avaliada como modelo de continuação, não como assistente:
1. loss e bits por byte em validação/teste reservados;
2. tokenizer round-trip em PT-BR, incluindo acentos, pontuação, números e quebras de linha;
3. continuações livres geradas de prefixos do split de teste reservado;
4. revisão humana de ortografia, gramática, validade lexical, repetição, coerência e continuidade;
5. hashes do corpus, split, tokenizer e checkpoint vinculados ao relatório.

O avaliador de continuação presente na trilha PR #138/#140 declara expressamente que mede continuação de linguagem-base, não instruction-following nem conversa pós-SFT. O primeiro piloto concluiu treino e verificação de paridade ONNX, mas a avaliação de continuação parou por erro de importação (`ModuleNotFoundError: motor_generativo`). A correção da importação foi adicionada na trilha PR #140 e tem teste de execução fora da raiz do repositório; falta executar a avaliação e preencher a revisão humana das amostras. A auditoria de diversidade não substitui essa revisão.

### Depois do SFT — candidata conversacional

A candidata final deve responder ao BACH-HUMAN-PT-v1:
- 31 casos e 83 verificações determinísticas;
- gate automático conforme `avaliacao/criterios.json`;
- respostas brutas preservadas;
- revisão humana cega, com rubrica 0–4;
- checkpoint e tokenizer identificados por hash exato.

Os 31 casos, critérios e gabaritos permanecem exclusivamente em avaliação. Não podem ser copiados para pré-treino, SFT, RAG ou geração de dados sintéticos.

## Situação e próxima sequência

- A preparação humana ampliada passou, com 717 conversas/exemplos e 306 respostas preferidas; nenhum exemplo rejeitado foi usado.
- A auditoria de diversidade lexical passou, mas mede repetição/concentração, não qualidade semântica.
- Há 86 conversas multi-turno; ampliar esse tipo de dado ainda é importante para memória e continuidade.
- A base continua sem aprovação de linguagem-base; a allowlist permanece vazia.
- O benchmark final de 31 casos permanece intacto e reservado à candidata pós-SFT.
- Nenhum checkpoint foi promovido, ativado ou publicado.

Próxima sequência: executar a avaliação de continuação no mesmo corpus/split vinculado ao checkpoint; fazer a revisão humana das amostras; concluir o auditor secundário e reconciliar as métricas; ampliar fontes PT-BR autorizadas e diversas; somente depois executar um SFT (a versão diagnóstica, se autorizada, nunca será elegível para produção). Reavaliar a candidata conversacional nos 31 casos e passar por revisão humana cega.
