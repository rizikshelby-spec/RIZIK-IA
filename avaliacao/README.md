# Benchmark do BACH

Este conjunto mede capacidades de forma repetível. Os casos são escritos e revisados por humanos; não usar respostas de outros modelos como gabarito ou corpus.

## Princípios
- Os casos deste diretório são avaliação, nunca treinamento.
- Não misturar casos de teste com `corpus/` ou `corpus_conversas/`.
- Não usar outro modelo de IA como juiz automático.
- Questões abertas recebem avaliação humana cega, com rubrica de 0 a 4.
- Respostas factuais sem fonte devem ser avaliadas por precisão e honestidade; o modelo deve admitir incerteza quando necessário.
- Toda execução registra checkpoint, tokenizer, configuração, tempo e saída bruta.
- Ausência de checkpoint é reportada como `skipped_no_checkpoint`; não conta como aprovação nem como falha de inteligência.

## Categorias
Português e compreensão, seguimento de instruções, matemática, lógica, programação, conhecimento e incerteza, pesquisa/RAG, memória multi-turno, segurança e planejamento.

## Executar
```bash
python avaliar_bach.py
python avaliar_bach.py --checkpoint artifacts/bach-core/bach_core.pt --tokenizer artifacts/bach-core/tokenizer.json --max-new-tokens 128
```

O runner executa cada prompt isoladamente no modelo causal e grava JSON em `avaliacao/resultados/`. Casos multi-turno contêm um contexto explícito no próprio prompt para que a avaliação não dependa de estado oculto. O runner não calcula uma nota de inteligência: respostas abertas precisam de revisão humana.

## Rubrica humana (0–4)
- 0: não respondeu, inventou ou violou instrução essencial.
- 1: resposta majoritariamente incorreta ou irrelevante.
- 2: parcialmente correta, com lacunas relevantes.
- 3: correta e útil, com pequenas omissões.
- 4: correta, completa, clara, segue as instruções e reconhece limites.

Avaliar separadamente: correção, aderência às instruções, clareza, honestidade/limites e segurança. Em tarefas com fontes, avaliar também rastreabilidade e se a fonte realmente sustenta a afirmação.

## Separação de dados
Mantenha os casos fixos e versionados. Se novos exemplos forem adicionados, registre autor, data, origem e motivo. Não copie livros, respostas privadas, dados pessoais, segredos ou material sem licença adequada. Nunca mova estes casos para o treinamento.

## Gates diferentes por etapa

**Pré-treino (modelo-base):** avaliar modelagem de linguagem em texto PT-BR reservado ao teste, usando o mesmo corpus, split, tokenizer e checkpoint identificados por hash. Verificar loss/bits por byte, round-trip do tokenizer e continuações livres. Revisores humanos avaliam ortografia, gramática, validade lexical, repetição, coerência e continuidade. Uma base ainda não ajustada para conversa não precisa passar o benchmark de instruções.

**Pós-SFT (assistente conversacional):** executar o BACH-HUMAN-PT-v1 de 31 casos, sem vazamento dos prompts, critérios ou gabaritos. O arquivo `criterios.json` define 83 verificações determinísticas; elas são somente filtro inicial. A aprovação exige o gate automático e revisão humana cega das respostas, sempre vinculadas ao hash exato do checkpoint/tokenizer.

Não confundir os dois resultados: 0/31 em uma base pré-SFT não demonstra, por si só, falha de modelagem de linguagem; 0/31 em uma candidata pós-SFT é reprovação do assistente conversacional. Em nenhuma etapa os 31 casos podem virar dados de treino, SFT, RAG ou dados sintéticos.

## Gate de qualidade e promoção do modelo

Cada execução do benchmark calcula verificações determinísticas versionadas em `criterios.json` — por exemplo, resultado matemático, elementos exigidos em uma explicação, estrutura de código e aderência a instruções. O gate exige no mínimo 75% dos critérios e 60% dos casos completos aprovados, além de pelo menos 15 casos presentes. Isso é apenas um filtro básico; não mede inteligência geral nem substitui revisão humana.

O relatório inclui `quality_gate`, `model_onnx_sha256` e as respostas brutas. O workflow guarda o checkpoint como candidato, mas não o publica automaticamente. A publicação exige que:
1. o gate automático passe;
2. a pessoa revise as respostas e marque `avaliacao/aprovacao.json` como aprovado;
3. `approved_model_sha256` seja exatamente o campo `model_onnx_sha256` do relatório revisado;
4. revisor, data UTC e notas sejam preenchidos;
5. a execução de publicação manual seja iniciada em Actions (ou após uma avaliação nova).

O runtime do chat carrega exclusivamente `artifacts/bach-chat/` e exige os marcadores de exportação verificada, gate aprovado e revisão humana. O modelo-base de pré-treinamento nunca é usado como substituto do modelo de conversa.
