# Protocolo de generalização neural 20/23 e liberação dos 31 casos

**Estado:** protocolo implementado em candidato; nenhum novo checkpoint aprovado ou publicado.

## Ordem obrigatória

1. Pré-treino-base só pode começar após direitos independentes, diversidade por autoria e escala mínima aprovados antes do BPE e do otimizador.
2. SFT só pode começar após a base aprovada e após o corpus conversacional humano passar por consentimento, direitos, diversidade, holdouts e escala.
3. O SFT produz dois candidatos pareados no mesmo conjunto: controle (peso EOS 1.0) e EOS ponderado (peso configurado).
4. Ambos são avaliados diretamente no Transformer em 23 tarefas inéditas, sem solver, RAG, web, serviço externo ou os 31 casos congelados.
5. A suíte de runtime precisa completar 23/23. O candidato neural precisa aprovar pelo menos **20/23**, com hashes íntegros, evidência de alteração real dos pesos, validação melhorada e EOS coerente por tarefa.
6. Se ambos passarem, a seleção é determinística: mais tarefas aprovadas, maior taxa EOS, menor test loss; desempate pelo nome do candidato.
7. Só depois de uma execução manual bem-sucedida de **Validar BACH AI** em `main`, com o relatório e SHA-256 correspondentes, o workflow separado de 31 casos pode ser disparado.
8. A aprovação neural não aprova publicação. Direitos, revisão humana e gate de qualidade/publicação continuam separados.

## Integridade da avaliação

- A suíte neural exige exatamente 23 registros, IDs únicos e campos booleanos `content_passed`, `eos_reached` e `passed`.
- Para cada tarefa, `passed == content_passed and eos_reached`.
- A taxa EOS declarada deve corresponder à soma dos 23 resultados individuais.
- O relatório precisa identificar o run de SFT que produziu o candidato.
- Checkpoint, tokenizer, manifesto, ONNX, evidência de atualização neural e relatório são verificados por SHA-256.
- Uma suíte incompleta (22/23), 19/23 ou relatório derivado dos 31 casos é reprovado.
- O seletor compara apenas candidatos que já passaram 20/23; se nenhum passar, o benchmark de 31 casos permanece bloqueado.

## Proibição de benchmark prematuro

Os workflows de pré-treino e SFT não executam `avaliar_bach.py` nem o benchmark congelado de 31 casos. O workflow legado que usava corpus sintético está desativado. O relatório histórico dos 31 casos pode ser consultado como referência somente depois da nova prova neural.

## Bloqueios atuais conhecidos

- Pré-treino: 1.676.586 tokens para 2.215.296 parâmetros, abaixo do piso operacional de 20 tokens/parâmetro (44.305.920 tokens).
- Direitos: 23 fontes com três revisões independentes por fonte ainda pendentes (69 decisões).
- Autoria: concentração extrema no pré-treino e apenas cinco componentes independentes no conjunto OASST auditado.
- SFT: a fila OASST atual não atinge o mínimo de 1.800 conversas, 1.440 treino, 180 validação e 180 teste exigido pelo workflow.
- Coleta humana: o plano reserva 30 coortes, 1.800 conversas, 120 participantes e quatro revisões por conversa; ainda não há participantes/conversas aprovados atribuídos.

**Decisão atual:** não iniciar treinamento nem criar checkpoint enquanto os bloqueios de direitos, escala e diversidade persistirem. Os 31 casos continuam congelados e fora do treinamento e da avaliação neural independente.
