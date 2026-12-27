# BACH: expansão de corpus licenciado

Resultado concreto: manifesto novo versionado e scripts de seleção e deduplicação, sem baixar corpus novo, sem treinar e sem merge.

Estado medido: corpus atual com 130.910.104 tokens de treino. Alvo de 461.276.160 tokens. Faltam 330.366.056 tokens.

Correção de licença: o GigaVerbo de pré-treino não tem licença única Apache-2.0. O cartão manda respeitar cada origem. Na amostragem, só HPLT limpo, com CC0 declarado, passou no filtro de licença clara. FineWeb-2, mC4 e Common Crawl ficam fora.

Plano seguro: mais 180 a 220 milhões de tokens de HPLT filtrado, mais 110 a 150 milhões da Wikipédia em português fora do recorte atual, com CC BY-SA 4.0 e atribuição. Para conversa, GigaVerbo SFT com Apache-2.0 declarado, meta de 3 a 5 milhões de tokens de resposta, com validação e teste separados.

Amostras reais no tokenizador da BACH: HPLT manteve 4.847 de 20.000 documentos, com 6.879.604 tokens. Wikipédia amostrou 5.000 artigos, com 2.960.348 tokens. SFT manteve 5.560 de 20.000 registros, com 553.932 tokens de resposta.

Regras: somente BACH, sem modelo ou API de IA externa. Avaliação de 200 e casos congelados fora de treino e escolha. Remoção de contaminação somente por assinatura cega. Antes de treinar: deduplicar contra o corpus atual, separar splits novos, registrar hash por arquivo e passar no portão com contagem BPE real.
