# Biblioteca de conversas e SFT da BACH

A BACH tem um Transformer decoder-only próprio, treinado do zero. O SFT ajusta esse checkpoint com conversas revisadas e continua sem usar outro modelo nem API de inferência.

## Estado do corpus atual

O lote presente em `conversas.jsonl` foi gerado por IA. O manifesto em `fontes.json` marca `training_permission: false`, não comercial e sem revisão jurídica. O validador bloqueia esse lote para pré-treino, SFT, embeddings, RAG e avaliação independente.

Não remova esse bloqueio para fazer o treino passar. Substitua o lote por material humano próprio ou por fontes com autorização verificável, registre a origem e faça revisão factual, linguística e de segurança. Só então a equipe pode atualizar o manifesto.

## Fontes públicas em português brasileiro (candidatas, não aprovadas)

O importador reúne duas exportações humanas do OpenAssistant, cada uma fixada por revisão e SHA-256:

- OASST1: 88.838 mensagens prontas para exportação.
- OASST2: 135.174 mensagens prontas para exportação, incluindo 2.699 marcadas como pt-BR na documentação da fonte.

Essas contagens são do publicador e não representam exemplos aprovados pela BACH. A quantidade aproveitável só é conhecida depois dos filtros de idioma, revisão, exclusão, conteúdo sintético, moderação e integridade.

Para preparar uma cópia candidata local, instale requirements-corpus.txt e execute scripts/importar_oasst_ptbr.py.

O resultado fica isolado em corpus_conversas/candidatos/openassistant_ptbr/. A coleta também roda automaticamente quando o importador ou seu workflow é atualizado na main. O GitHub Actions entrega o artefato bach-openassistant-ptbr-candidate por 14 dias.

O importador preserva os caminhos completos das árvores e mantém cada origem identificada. Exige lang=pt-BR, review_result=true, deleted=false, synthetic=false e tree_state=ready_for_export; remove mensagens sinalizadas por rótulos de risco, falhas de tarefa ou indicadores elevados do Detoxify; confere o SHA-256 exato de cada arquivo e não exporta IDs individuais de usuários.

**Nenhuma dessas fontes está autorizada para treinamento dentro do projeto ainda.** Os manifestos permanecem com training_permission=false, commercial_use_allowed=false e legal_reviewed=false. Revise a licença, atribuição e amostras dos dois conjuntos. Só uma aprovação humana documentada poderá alterar essas permissões. A coleta não altera o corpus ativo e não inicia SFT.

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
