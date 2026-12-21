# OASST PT-BR — pares de preferência humana (21/12/2026)

## Resultado da extração

Execução de importação: 50897812635  
Artefato: bach-openassistant-ptbr-candidate, ID 17480800129  
SHA-256 do ZIP: 3492c3997def7c1da4bdf0428b7f6e81f36e3ea3e8f6642566bc243adb1a11f1

O pacote mantém dois arquivos com finalidades diferentes:

- conversas.jsonl: 411 caminhos de diálogo PT-BR elegíveis, 1.038 mensagens distintas no relatório, usados pela preparação SFT existente.
- preferencias.jsonl: 779 pares de comparação humana, extraídos exclusivamente de respostas irmãs com rank explícito. O arquivo não é consumido pelo preparador SFT.

Distribuição:
- OASST1: 209 caminhos, 506 mensagens elegíveis, 346 pares de preferência.
- OASST2: 202 caminhos, 532 mensagens elegíveis, 433 pares de preferência.
- Total: 779 pares, todos sinalizados como human_rank na extração real.

## Como o par é formado

Cada registro de preferencias.jsonl contém prompt, chosen, rejected, origem, IDs de proveniência, família da árvore e o sinal humano usado.

A comparação acontece apenas quando respostas assistant pertencem ao mesmo prompt PT-BR e existe sinal explícito:
1. rank humano: menor rank é preferido (rank 0 sobre rank 1 ou superior);
2. fallback de qualidade agregada: usado somente quando não existe separação de rank e o conjunto possui pontuações humanas de quality distintas.

Não se inventam pares quando as avaliações empatam. Respostas alternativas só podem participar se passarem pelos mesmos filtros do corpus de conversa: pt-BR, revisão positiva, não removida, não sintética, árvore pronta, rótulos de moderação/PII abaixo dos limites e sanitização de contatos.

A sanitização é aplicada separadamente ao prompt, chosen e rejected. IDs de usuário não são exportados; IDs de registros de origem são preservados apenas para proveniência.

## Uso permitido no projeto

- O arquivo preferencias.jsonl é um candidato isolado para uma futura experiência DPO/preference optimization.
- Não copiar rejected para conversas.jsonl.
- Não misturar preferencias.jsonl com o SFT assistant-only atual.
- Não iniciar DPO enquanto não existir um checkpoint conversacional base que passe o gate independente.
- Não publicar ou ativar modelo só porque há pares humanos disponíveis.

O relatório registra preference_training_started=false e preference_dataset_separate_from_sft=true. Nenhum treinamento de preferência foi iniciado nesta importação.

## Validação

O workflow de fine-tuning próprio da BACH executou os testes do importador e passou na execução 50897812622. A importação completa dos dados terminou em sucesso na execução 50897812635. A validação geral BACH AI terminou em sucesso na execução 50897812437.

A extração demonstra que existe sinal humano adicional além das respostas preferidas já usadas no SFT. Ela não demonstra que os pesos atuais conseguem interpretar esse sinal, nem corrige a insuficiência do pré-treino.
