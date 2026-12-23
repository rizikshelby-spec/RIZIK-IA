# Biblioteca de conversas e SFT da BACH

A BACH tem um Transformer decoder-only próprio, treinado do zero. O SFT ajusta esse checkpoint com conversas revisadas e continua sem usar outro modelo nem API de inferência.

## Estado do corpus atual

O lote presente em `conversas.jsonl` foi gerado por IA. O manifesto em `fontes.json` marca `training_permission: false`, não comercial e sem revisão jurídica. O validador bloqueia esse lote para pré-treino, SFT, embeddings, RAG e avaliação independente.

Não remova esse bloqueio para fazer o treino passar. Substitua o lote por material humano próprio ou por fontes com autorização verificável, registre a origem e faça revisão factual, linguística e de segurança. Só então a equipe pode atualizar o manifesto.

## Fonte conversacional OASST PT-BR (candidato autorizado para SFT)

O importador reúne duas exportações humanas do OpenAssistant, fixadas por revisão imutável e SHA-256:

- OASST1: revisão `fdf72ae0827c1cda404aff25b6603abec9e3399b`.
- OASST2: revisão `2816f8648c217d06f500f6033da32a8d643433c8`.
- Licença declarada pelas fontes: Apache-2.0, com atribuição e avisos preservados.

O pacote candidato produzido em 21/12/2026 contém 411 caminhos de conversa e 1.038 mensagens elegíveis, após filtros de idioma pt-BR, revisão positiva, exclusão, conteúdo sintético, moderação, integridade e dados de contato. IDs individuais de usuários não são exportados. Três e-mails foram redigidos.

O mesmo pacote contém 779 pares de preferência humana, derivados de respostas irmãs com rank explícito; os pares correspondem a 538 perguntas únicas. Na preparação do SFT, entram somente os textos `chosen` com rank 0, depois da deduplicação contra conversas existentes. A resposta `rejected` serve apenas para auditoria da preferência e nunca é copiada para o dataset de treino. Uma análise offline preliminar identificou 146 pares pergunta/resposta potencialmente novos depois da deduplicação; o total definitivo deve ser recalculado pelo preparador e registrado com SHA-256.

A preparação cria clusters opacos usando os autores das mensagens `assistant` que realmente aparecem nos caminhos exportados para SFT. A seleção de rank/quality do importador é aplicada primeiro: respostas alternativas descartadas não conectam famílias. Quando não existe preferência humana explícita, os ramos continuam elegíveis e os autores de todos os caminhos preservados permanecem no mesmo grupo. O mesmo autor de resposta escolhido não pode aparecer em mais de um split. Autores de mensagens `prompter` não formam a identidade do split, pois essas mensagens são apenas contexto de entrada. Os IDs originais ficam apenas em memória e não aparecem no JSONL exportado. Conversas e preferências são reunidas antes da divisão treino/validação/teste; origem, autoria das respostas escolhidas, tarefa e estrutura permanecem disjuntas.

O lote OASST fica reservado ao SFT. Não deve ser reutilizado como pré-treinamento, nem misturado a material sintético.

O manifesto desse pacote registra `training_permission: true`, `commercial_use_allowed: true` e `legal_reviewed: true`, com autorização explícita do proprietário em 21/12/2026 para as duas revisões fixadas. A licença Apache-2.0 e as condições de atribuição/aviso foram verificadas para esse escopo. Esse registro é a revisão interna do projeto, não um parecer jurídico independente; não deve ser estendido a outras revisões ou fontes automaticamente.

O artefato `bach-openassistant-ptbr-candidate` foi salvo na execução do GitHub Actions `50837345500`. O workflow de SFT deve consumir esse artefato existente, não rebaixar os datasets nem reexecutar a importação. O preparador gera divisões separadas por pergunta, árvore, autoria, tarefa e estrutura; só a partição de treino alimenta o SFT, com validação e teste externos preservados.

**Limite de qualidade:** 411 caminhos ainda formam um corpus relativamente pequeno para um modelo geral. Ele é um primeiro conjunto humano de SFT, não evidência de que o modelo já domina português, raciocínio, fatos ou código. O checkpoint só pode ser promovido após benchmark independente, inspeção das respostas e validação técnica.

O lote legado em `conversas.jsonl` continua bloqueado porque foi gerado por IA. Não misture esse arquivo ao candidato OASST. A importação Dataseek de pré-treinamento continua em quarentena, sem permissão de treino até concluir a revisão individual de direitos e amostras.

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
