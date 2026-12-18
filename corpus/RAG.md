# Busca híbrida local da BACH

O índice de conhecimento agora pode usar BM25 combinado com vetores esparsos locais.

## Representação
- Hashing FNV-1a determinístico de palavras e n-gramas de caracteres (3, 4 e 5).
- Pesos TF-IDF e normalização L2.
- Similaridade por produto escalar/cosseno.
- Combinação: 58% score vetorial + 42% BM25 normalizado.

## Limites
Isto é uma representação vetorial lexical e determinística, não embeddings neurais treinados. Ajuda com flexões, pequenas variações ortográficas e sobreposição de subpalavras, mas não entende sinônimos ou relações conceituais arbitrárias. Não usa API nem modelo de terceiros. Índices antigos BM25 v1 continuam aceitos; gere novamente o índice para obter vetores v2:

\`python construir_indice_rag.py --data corpus --manifest corpus/fontes.json --out rag/index.json\`

Os resultados continuam exigindo conferência das fontes originais.


## Gate de fontes na resposta

A busca usada para responder ao usuário deve passar `approvedOnly: true`. Um trecho só é elegível quando a licença está na allowlist e o registro indexado preserva `training_permission=true`, `commercial_use_allowed=true`, `legal_reviewed=true` e uma nota de revisão documental. Itens candidatos, permissões ausentes, materiais de pesquisa restritos e conteúdo sem autorização não entram nas respostas do RAG. O construtor do índice copia esses metadados do manifesto validado; índices antigos sem tais campos continuam legíveis para avaliação de recuperação, mas não são tratados como fonte aprovada para respostas.
