# Biblioteca de conversas e SFT da BACH

A BACH tem um Transformer decoder-only próprio, treinado do zero. O SFT ajusta esse checkpoint com conversas revisadas e continua sem usar outro modelo nem API de inferência.

## Estado do corpus atual

O lote presente em `conversas.jsonl` foi gerado por IA. O manifesto em `fontes.json` marca `training_permission: false`, não comercial e sem revisão jurídica. O validador bloqueia esse lote para pré-treino, SFT, embeddings, RAG e avaliação independente.

Não remova esse bloqueio para fazer o treino passar. Substitua o lote por material humano próprio ou por fontes com autorização verificável, registre a origem e faça revisão factual, linguística e de segurança. Só então a equipe pode atualizar o manifesto.

## Fonte conversacional OASST PT-BR (quarentena; treinamento bloqueado)

O importador reúne duas exportações humanas do OpenAssistant, fixadas por revisão imutável e SHA-256:

- OASST1: revisão `fdf72ae0827c1cda404aff25b6603abec9e3399b`.
- OASST2: revisão `2816f8648c217d06f500f6033da32a8d643433c8`.
- Licença declarada pelas fontes: Apache-2.0, sujeita às condições de atribuição e avisos.

A execução mais recente de importação registrada nesta documentação é o workflow GitHub Actions `51627249839`, no commit `3cc8c544b89d9065e525461fd7ef79d8f2f3cf99`. O artefato agregado contém 411 caminhos de conversa elegíveis, 1.038 mensagens elegíveis e 779 pares de preferência humana. Os pares de preferência permanecem separados e não são, por si só, conversas SFT.

**Estado efetivo de autorização: BLOQUEADO.** O manifesto produzido nessa execução registra `training_permission: false`, `commercial_use_allowed: false`, `legal_reviewed: false` e `independent_reviews_complete: false`. A licença Apache-2.0 identificada e a autorização do proprietário não substituem as três revisões independentes obrigatórias para cada arquivo de origem exato.

O relatório `preparacao.json` registra seis bloqueadores pendentes: revisão independente de conteúdo, revisão independente de direitos e revisão comercial para OASST1 e OASST2. São necessárias três revisões humanas independentes por fonte, vinculadas ao SHA-256 exato. Até a conclusão e aprovação dessas revisões, o corpus permanece em quarentena.

A execução `51627249839` confirmou explicitamente:

- `training_started: false`;
- `sft_started: false`;
- `sft_artifacts_created: false`;
- `holdout_artifacts_created: false`;
- `checkpoints_modified: false`.

A importação bem-sucedida comprova apenas a extração e a preparação do candidato em quarentena. Não significa autorização de treinamento, aprovação comercial, aprovação jurídica independente ou liberação para SFT. Não consumir o artefato no treinamento enquanto os bloqueadores permanecerem.

O lote legado em `conversas.jsonl` continua bloqueado porque foi gerado por IA. Não misture esse arquivo ao candidato OASST. A importação Dataseek de pré-treinamento também continua em quarentena, sem permissão de treino até concluir a revisão individual de direitos e amostras.

Veja a comparação de fontes, licenças e limitações em CATALOGO_FONTES_PUBLICAS.md.

## Formato

Cada linha JSONL precisa de `source_id`, `category` e `families` com `origin`, `authorship`, `task` e `structure`. Os campos de proveniência permitem separar treino, validação e teste sem misturar perguntas ou famílias de conteúdo.

O formato antigo de um turno continua aceito:

```json
{"user":"Como funciona a energia solar?","assistant":"A energia solar transforma luz em eletricidade...","source_id":"FONTE-001","category":"ciência","families":{"origin":"artigo-1","authorship":"autora-1","task":"explicação","structure":"pergunta-resposta"}}
```

Para preservar contexto, use conversas com vários turnos:

```json
{"messages":[{"role":"user","content":"O que é energia solar?"},{"role":"assistant","content":"É energia obtida da luz do Sol."},{"role":"user","content":"E como vira eletricidade?"},{"role":"assistant","content":"Painéis fotovoltaicos convertem parte da luz em corrente elétrica."}],"source_id":"FONTE-001","category":"ciência","families":{"origin":"artigo-1","authorship":"autora-1","task":"explicação em etapas","structure":"diálogo de quatro turnos"}}
```

As mensagens devem alternar entre `user` e `assistant`, começar com `user`, terminar com `assistant`, e conter apenas texto. O treinamento agora usa janelas consecutivas de contexto e aplica a perda em todas as falas do assistente, não apenas na última resposta da conversa. A separação entre treino, validação e teste continua sendo feita por conversa e por famílias de proveniência.

## Treinamento

Depois de substituir o corpus e aprovar as fontes:

```bash
python validar_corpus.py --kind conversation --data corpus_conversas/conversas.jsonl --manifest corpus_conversas/fontes.json
python treinar_conversas.py --data corpus_conversas/conversas.jsonl --base-dir artifacts/bach-core --out-dir artifacts/bach-chat --epochs 30 --grad-accumulation 2
python exportar_motor_onnx.py --checkpoint artifacts/bach-chat/bach_core.pt --tokenizer artifacts/bach-chat/tokenizer.json --out artifacts/bach-chat/bach_core.onnx
```

O SFT registra a perda de validação antes e depois do ajuste, usa aquecimento e decaimento da taxa de aprendizado, acumula gradientes para reduzir a memória necessária e seleciona o melhor checkpoint pela validação. A perda e o benchmark não substituem revisão humana; nenhum checkpoint é ativado automaticamente.

Um modelo pequeno aprende padrões limitados. O corpus precisa cobrir português, conversa de vários turnos, conhecimento, raciocínio, código e segurança, com um conjunto de teste que não participe do ajuste.
