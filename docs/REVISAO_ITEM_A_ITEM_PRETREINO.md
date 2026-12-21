# Revisão item a item para pré-treinamento

O corpus preparado pelo Project Gutenberg permanece como candidato. A declaração de domínio público nos Estados Unidos e a data de falecimento do autor são pistas para revisão, não uma autorização automática para o projeto.

A declaração do usuário de que revisou o conteúdo dos 15 títulos registra somente revisão de conteúdo. Ela não preenche nem substitui a revisão documental de direitos, a inspeção de materiais de terceiros, a avaliação de dados pessoais ou a autorização comercial.

## Uma linha por documento

Use `corpus_candidatos/modelo_decisoes_revisao.csv`. Deve existir exatamente uma linha para cada `source_id` e `document_sha256` do manifesto gerado por `preparar_corpus_publico.py`. O script exige os seguintes dados:

- `document_sha256`: hash SHA-256 idêntico ao manifesto.
- `rights_status`: `approved_public_domain` somente após revisão documental.
- `reviewer`, `review_date`, `notes`: responsável, data ISO (AAAA-MM-DD) e justificativa da revisão do conteúdo.
- `personal_data_status`, `third_party_status`, `edition_review_status`: todos `clear), depois de verificar dados pessoais, edição/versão exata, traduções, notas, imagens, prefácios e outros materiais de terceiros.
- `jurisdiction`, `rights_basis`, `rights_evidence_url`: jurisdição, fundamento específico e evidência HTTPS independente da página de origem do texto.
- `legal_reviewer`, `legal_review_date`, `legal_review_reference`: revisão de direitos por pessoa diferente de quem revisou o conteúdo, com referência documental identificável.
- `commercial_use_status`, `commercial_reviewer`, `commercial_review_date`, `commercial_use_reference`: aprovação de uso comercial separada, por terceira pessoa diferente das duas revisões anteriores.
- `third_party_review_note`: registro da inspeção dos elementos de terceiros.

O script não visita nem valida juridicamente as URLs; registra as evidências e as decisões humanas informadas. A URL, o fundamento e os responsáveis precisam ser conferidos pelas pessoas revisoras. Não use a própria página do Project Gutenberg como evidência independente de direitos.

## Bloqueios obrigatórios

Qualquer hash divergente, decisão ausente, duplicada, data inválida, campo incompleto ou ressalva bloqueia a geração do manifesto. O script não preenche aprovações e não sobrescreve um manifesto de saída existente.

O manifesto de saída preserva a estrutura `sources` e `documents` esperada pelo validador `validar_corpus.py`. Os campos `training_permission`, `legal_reviewed` e `commercial_use_allowed` só são marcados como verdadeiros depois das três revisões separadas exigidas. O código não inicia treinamento.

## Gerar o manifesto aprovado

Somente depois de completar e conferir todas as revisões documentais:

```bash
python scripts/aplicar_revisao_public_domain.py \
  --manifest corpus_candidatos/fontes.json \
  --decisions corpus_candidatos/decisoes_revisao.csv \
  --out corpus-aprovado
```

Não marque itens como aprovados apenas para destravar a execução. A declaração de revisão de conteúdo já existente continua separada e não autoriza treinamento por si só.
