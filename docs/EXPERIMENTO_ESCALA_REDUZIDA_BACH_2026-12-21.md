# BACHGPT — piloto de escala reduzida e adequação BPE (21/12/2026)

## Motivo

O checkpoint-base de 2.215.296 parâmetros foi treinado com 1.080.113 tokens BPE únicos no split de treino (0,4876 tokens/parâmetro). Isso é uma incompatibilidade grave entre a dimensão do modelo e o volume de dados disponível. A comparação anterior de SFT também reprovou no gate conversacional.

Foi encontrada uma falha na medição da curva original: a cada 100 passos, o campo `train_loss` era apenas a loss do último minibatch aleatório, enquanto `validation_loss` era calculada em até 64 janelas fixas distribuídas no split de validação. Esses valores não eram comparáveis. O valor do minibatch agora é mantido como `last_minibatch_loss`, separado da loss de treino de avaliação.

## Projeto do experimento

O piloto testa a alternativa de reduzir a capacidade do modelo sem acrescentar fontes em quarentena.

- Corpus de pré-treino: somente as 12 obras Gutenberg já autorizadas item a item, mantendo a divisão original de 10 obras para treino, 1 para validação e 1 para teste.
- Tokenizadores comparados: Byte-BPE v2 com vocabulários-alvo de 512, 1.024 e 2.048, treinados exclusivamente nos textos das 10 obras de treino.
- Arquitetura mantida igual nos três candidatos: width 24, 2 camadas, 3 heads, contexto 220; a quantidade de parâmetros varia com o tamanho do vocabulário (aproximadamente 32 mil, 44 mil e 69 mil).
- Parâmetros de treino comuns: batch 8, seed 20261221, learning rate 0,0003, até 1.200 passos (o workflow permite até 2.000) e avaliação a cada 100 passos.
- O limite configurado para este experimento é 15 tokens/parâmetro. A referência de 20 é uma heurística diagnóstica derivada de modelos muito maiores, não uma lei universal; os valores reais continuam registrados por candidato. O limite 15 só autoriza este piloto experimental, não promove pesos.

## Curva de aprendizagem comparável

No início (step 0) e a cada intervalo de avaliação, treino e validação são medidos pelo mesmo método:

- até 64 janelas determinísticas e distribuídas uniformemente dentro de cada split;
- média de cross-entropy de próximo token;
- mesmas dimensões de janela para treino e validação;
- cada ponto grava `train_loss`, `validation_loss` e, separadamente, `last_minibatch_loss`.

O arquivo `loss_curve.json` preserva todos os pontos. O manifesto também grava as métricas do melhor checkpoint.

## Adequação do tokenizer ao português conversacional

Além de compressão no texto literário, cada candidato é avaliado nos holdouts independentes do pacote OASST PT-BR importado na execução 50897812635:

- 37 conversas externas de validação;
- 45 conversas externas de teste.

Esses holdouts não são usados no pré-treino nem para aprender merges BPE. O script `scripts/avaliar_tokenizador_conversacional_ptbr.py` apenas tokeniza mensagens reservadas e mede bytes/token, tokens/palavra, fração de palavras em um token, segmentação de palavras acentuadas e round-trip UTF-8. Ele não altera o tokenizer.

O resultado permite identificar se o BPE aprendido em obras literárias clássicas está fragmentando excessivamente o português conversacional moderno. Round-trip bem-sucedido, por si só, só comprova integridade UTF-8; não comprova adequação linguística.

## Métricas de comparação

Os candidatos serão comparados por:

1. Curva train/validation cross-entropy obtida com método idêntico.
2. Bits por byte UTF-8 em treino, validação e teste, para reduzir o efeito da diferença no tamanho dos tokens entre vocabulários.
3. Bytes por token e fragmentação média de palavras nos holdouts conversacionais, incluindo palavras acentuadas.
4. Loss no teste de texto e benchmark conversacional independente de 31 casos.

Loss/token isolada não será usada para escolher o tokenizer, pois o tamanho do vocabulário altera a escala dessa métrica. Bits/byte melhora a comparação entre tokenizadores, mas não mede sozinho gramática, coerência ou capacidade conversacional.

## Limites e promoção

O experimento não usa os 14 novos textos Gutenberg em quarentena, Carolina, Dataseek nem outros candidatos sem autorização. O conjunto de diálogos OASST reservado é usado apenas para auditoria do tokenizer, nunca como alvo de pré-treino neste workflow.

Os três resultados ficam em artefato experimental. O workflow não executa SFT/DPO, não altera `artifacts/bach-chat/status.json`, não muda `avaliacao/aprovacao.json`, não publica modelo e não ativa nenhum checkpoint.

Um modelo só pode ser considerado para uma nova etapa se:
- a curva mostrar queda de treino e validação com comportamento estável;
- a métrica no teste independente não indicar sobreajuste;
- o tokenizer não apresentar fragmentação excessiva no holdout conversacional;
- o benchmark conversacional e revisão humana aprovarem as respostas.

O workflow manual exige a frase de autorização `AUTORIZO EXPERIMENTO DE ESCALA BACH` e preserva os resultados por 30 dias.
