# Atualização da base RAG pública da BACH

A BACH consulta `rag/index.json.gz` em leitura local no navegador. O arquivo existente continua disponível; a rotina abaixo controla as futuras atualizações.

## Contrato obrigatório do artefato

A atualização não é disparada pelo pipeline de candidatos. Esse pipeline prepara obras para revisão e marca as fontes como pendentes, sem permissão de treinamento ou uso comercial. Ele não pode publicar automaticamente conteúdo no site.

Uma execução de aprovação deve gerar um artefato com o nome `bach-rag-publico-aprovado` (ou o nome fornecido ao workflow), contendo:

- `rag/index.json`: índice já construído a partir de documentos com proveniência;
- `rag/approval.json`: manifesto `schema_version: 1`, `status: approved` e `scope: public_rag`.

Cada entrada do manifesto deve conter `source_id`, `title`, `license`, `item_url`, `review_status: approved`, `legal_reviewed: true`, `redistribution_allowed: true` e `sha256` de 64 caracteres hexadecimais.

O workflow manual valida o manifesto e confere que todos os `source_id` presentes no índice correspondem a fontes aprovadas antes de compactar e publicar.

## Como publicar após a aprovação

Na aba Actions do GitHub, execute **Publicar biblioteca neural compacta da BACH** na branch `main`. Informe o ID da execução que criou o artefato aprovado e o nome exato desse artefato.

Não use `bach-corpus-candidatos-revisao`: esse artefato é apenas candidato e não tem autorização para publicação. A publicação do índice não inicia treinamento nem altera checkpoints.
