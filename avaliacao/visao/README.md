# Benchmark independente de visão — BACH

## Estado e escopo
A integração inicial usa ViT-GPT2 image captioning local em ONNX/WASM. O primeiro uso baixa aproximadamente 246 MB de pesos quantizados; o botão de análise é opcional para não consumir dados ou memória sem consentimento. A imagem fica no aparelho. O modelo produz legenda geral, não VQA: perguntas complexas sobre relações, contagem precisa e detalhes pequenos não são garantidas. O OCR existente é evidência separada.

## Conjunto de teste
Use imagens próprias, sintéticas ou com licença/permissão documentada. Para cada amostra, guarde hash SHA-256, legenda gerada, fatos visuais verificáveis e revisão humana cega. Não coloque rostos/dados pessoais sem base legal e autorização. Não invente resultados nem use a legenda como referência.

Formato JSONL:
`{"id":"img-001","image_sha256":"...","caption":"...","human_review":{"reviewer":"...","reviewed_at_utc":"...","factuality":2,"coverage":1,"hallucination":0}}`
Notas humanas: factualidade, cobertura e alucinação, cada uma de 0 a 2. O avaliador calcula média ponderada normalizada; aprovação inicial exige média >=0,75 e alucinação média <=0,5.

Execute `python avaliacao/visao/avaliar_visao.py resultados-humanos.jsonl`. Cada avaliador deve trabalhar sem ver a saída dos outros revisores. Esse benchmark mede legendagem; não autoriza alegar compreensão visual geral ou VQA.
