# Embeddings neurais próprios da BACH

O treinador `treinar_embeddings.py` implementa Skip-Gram com Negative Sampling (SGNS) em PyTorch. Os pesos começam aleatórios e são aprendidos do zero com coocorrência nos documentos autorizados do corpus.

## Treinar

Depois de preparar e revisar o corpus público:

```bash
python validar_corpus.py --kind text --data corpus --manifest corpus/fontes.json
python treinar_embeddings.py --data corpus --manifest corpus/fontes.json --out artifacts/bach-embeddings/embeddings.json
```

O workflow **Preparar corpus público da BACH para revisão** apenas baixa obras candidatas e produz um pacote de revisão com permissões bloqueadas. Ele não executa `validar_corpus.py`, não inicia `treinar_embeddings.py` e não publica vetores. O treinamento só pode ocorrer depois de revisão humana e atualização documentada das permissões de cada item.

## Método e limites

- Skip-Gram prevê palavras de contexto a partir de uma palavra central; amostras negativas treinam a separação entre pares observados e não observados.
- O vocabulário é aprendido somente nos documentos de treino. Documentos inteiros são separados em treino, validação e teste.
- O artefato inclui vetores, vocabulário, métricas, divisão documental, seed e hash.
- Os vetores são estáticos por palavra. Não representam o significado contextual de uma frase e não são um LLM.
- Um corpus inicial de poucas obras pode produzir associações literárias e históricas enviesadas. Métrica de pares não mede qualidade geral de respostas.
- Não ativar no RAG até avaliar cobertura, vizinhos semânticos, paráfrases, OOV, tamanho do artefato e desempenho no Safari/iPhone.
- Nenhum modelo externo, embedding pré-treinado ou API de IA é usado.

## Próxima etapa

Avaliar o artefato em pares semânticos revisados por humanos e então implementar a inferência local e o reranking híbrido. O hash/BM25 atual permanece como caminho seguro até essa etapa ser aprovada.
