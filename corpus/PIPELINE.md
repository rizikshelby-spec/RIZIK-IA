# Pipeline de organização do corpus BACH

O organizador recebe arquivos previamente obtidos e um manifesto revisado. Ele não faz scraping, não presume que um portal inteiro tenha uma licença comum, não cria respostas e não inicia treinamento.

## Coleções separadas

- `pretraining_text`: textos corridos para pré-treinamento do modelo de linguagem.
- `conversation`: JSONL com exemplos de diálogo revisados por humanos.
- `factual_reference`: fontes de consulta factual/científica; podem alimentar RAG, não entram automaticamente no pré-treino.
- `code`: código e documentação técnica; não executar arquivos durante a triagem.
- `structured_data`: CSV/JSON/JSONL para tarefas de dados; preservar esquema e documentação.

## Manifesto de entrada

Use um manifesto JSON com `schema_version: 1`, `sources` no mesmo formato de `fontes.json` e `items`:

```json
{
  "schema_version": 1,
  "sources": [],
  "items": [
    {"path":"livros/obra.txt","source_id":"FONTE-001","kind":"pretraining_text","topic":"literatura"},
    {"path":"dialogos/revisados.jsonl","source_id":"FONTE-002","kind":"conversation","topic":"portugues"},
    {"path":"artigos/estudo.pdf.txt","source_id":"FONTE-003","kind":"factual_reference","topic":"biologia"},
    {"path":"exemplos/algoritmo.py","source_id":"FONTE-004","kind":"code","topic":"python"},
    {"path":"dados/serie.csv","source_id":"FONTE-005","kind":"structured_data","topic":"estatistica"}
  ]
}
```

Cada fonte precisa passar pelo `validar_corpus.read_manifest`: licença permitida, permissão de treinamento, uso comercial e revisão documentados. A validação técnica não verifica a veracidade do conteúdo nem substitui revisão humana/jurídica.

## Executar

```bash
python organizar_corpus.py --input-dir ./materiais --manifest ./manifesto-entrada.json --out-dir ./staging-bach
python -m unittest scripts.testar_organizar_corpus -v
```

A saída é organizada por tipo e tópico, com manifesto contendo SHA-256 e relatório `staged_for_human_review`. A pasta de saída deve ser nova ou vazia. O script bloqueia caminhos fora da pasta de entrada, fontes não cadastradas, extensões incompatíveis, JSON/JSONL/CSV malformados e duplicatas exatas.

**Importante:** triagem técnica não significa aprovação para treinamento. Revisar licença por item, direitos de terceiros, privacidade, qualidade factual, idioma, duplicações aproximadas e adequação ao objetivo. Referências factuais, código e dados estruturados não devem ser misturados automaticamente ao fluxo de pré-treinamento textual. Nada é treinado nem publicado automaticamente.
