# Benchmark independente de visão — BACH

## Estado e escopo
A integração local usa `Xenova/vit-gpt2-image-captioning`, revisão imutável `077550ae0729f9af280c9d885ea9b0380fc8e815`, licença Apache-2.0, com Transformers.js `3.7.2` e ONNX/WASM. A imagem fica no aparelho. O primeiro uso baixa os pesos quantizados; uso offline depende de o cache permanecer disponível.

Este estágio produz legenda geral e combina texto do OCR existente como evidência separada. Não é VQA: não garante contagem, relações espaciais, leitura de detalhes pequenos ou respostas complexas. BACHGPT continua responsável pelo raciocínio e deve sinalizar incerteza quando a legenda/OCR não sustentarem uma conclusão.

## Conjunto de teste
Use imagens próprias, sintéticas ou com licença/permissão documentada. Cada imagem precisa de SHA-256, licença e legenda produzida pelo modelo. Duas pessoas devem revisar cada legenda de forma independente, sem ver a avaliação da outra. Não use rostos/dados pessoais sem base legal e autorização.

Formato JSONL:
```json
{"id":"img-001","image_sha256":"<64 hex>","source_license":"CC0 ou autorização documentada","caption":"legenda real gerada pela BACH","human_reviews":[{"reviewer":"revisor-01","reviewed_at_utc":"2026-12-13T00:00:00Z","factuality":2,"coverage":1,"hallucination":0},{"reviewer":"revisor-02","reviewed_at_utc":"2026-12-13T00:01:00Z","factuality":2,"coverage":1,"hallucination":0}]}
```
Notas humanas: factualidade, cobertura e alucinação, cada uma de 0 a 2. O avaliador rejeita hash inválido, ausência de licença, revisores duplicados ou menos de duas revisões.

## Métricas e aprovação
Execute `python avaliacao/visao/avaliar_visao.py resultados-humanos.jsonl`. Aprovação inicial exige média >=0,75 e alucinação média <=0,5, além da revisão humana e teste no iPhone. Isso mede legendagem, não VQA nem compreensão visual geral.
