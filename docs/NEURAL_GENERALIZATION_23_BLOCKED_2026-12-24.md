# BACH — resultado da avaliação neural independente de 23 tarefas (24/12/2026)

## Resultado

- Suíte de runtime: **23/23 tarefas aprovadas** no workflow oficial, no commit \`7a49c17aa54ac7b793121f9923aa686d7398875e\`.
- Sonda neural direta: **0/23** tarefas aprovadas tanto no checkpoint-base quanto no candidato SFT.
- EOS: **0/23** no checkpoint-base e **0/23** no candidato SFT, com decodificação determinística \`greedy top_k=1\`.
- Solucionadores, RAG, memória externa, pesquisa e serviços de IA externos: **não utilizados** na sonda neural.
- Os 31 casos congelados: **não utilizados** na suíte de 23 tarefas novas.

## Integridade dos artefatos

| Artefato | SHA-256 | Resultado |
|---|---|---|
| Checkpoint-base \`bach_core.pt\` | \`06928b5ee10334449ec5b0302f5d82597043a5e54a901478872daa91e92ce17c\` | Confere com a referência do candidato SFT |
| Checkpoint SFT \`bach_core.pt\` | \`47b5e071a3631ddac03c6fa544477d8ddb851ef5d35910146612db15e85d4dd9\` | Hash registrado |
| Tokenizer BPE v2 | \`762b857ae484d4ba08ab3434b53c293b8a217e4dbfe77730c3ad73317fb99117\` | Consistente nos dois artefatos |
| ONNX-base | \`e8c0e740e83fa2187d7ddbb1d095f405a7de804117d38d6a28c1fd03ee79a581\` | Confere com manifesto |
| ONNX-candidato SFT | \`799f5f6d297d3e51cca7d9c32545af74b061f3421b81d08c68965c3514740ed7\` | Confere com manifesto |
| Manifesto SFT | \`6183d4eca69457a39d5cd88fffc206ff473e4c0227e5dcf9613f127f3a4022f7\` | Hash registrado |

A exportação ONNX de ambos os modelos consta como validada por comparação numérica PyTorch/ONNX Runtime no workflow de treinamento. Esta rodada verificou hashes, metadados, configuração, número de parâmetros e correspondência do checkpoint-base/tokenizer; não refez localmente a inferência ONNX porque ONNX Runtime não está instalado no ambiente desta auditoria.

## Decisão

**Generalização neural reprovada.** A aprovação da suíte de runtime não foi tratada como aprendizagem da rede. A integridade dos arquivos passou, mas as respostas geradas diretamente pelos pesos continuaram incoerentes e não atingiram nenhum dos 23 critérios objetivos; tampouco houve encerramento EOS.

O candidato conversacional permanece não aprovado e não publicado. Nenhum peso foi modificado nesta avaliação.

## Bloqueio da avaliação congelada

A avaliação dos 31 casos **não foi liberada nem executada novamente**. O workflow oficial exige relatório independente aprovado, evidência neural com pelo menos 20 tarefas aprovadas e hashes exatos do checkpoint/tokenizer/manifesto, originados da \`main\`. O resultado desta avaliação não atende a condição neural. Não é correto ignorar esse bloqueio e depois alegar que a sequência de aprovação foi respeitada.

Próximo passo técnico: corrigir qualidade de dados e treinamento, produzir um novo candidato conversacional, repetir a mesma suíte neural independente e só então considerar liberar o benchmark congelado. Os 31 gabaritos continuam fora do treino, dos ajustes e desta avaliação.
