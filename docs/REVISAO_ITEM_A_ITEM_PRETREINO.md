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


## Gate estrito conectado ao motor (23/12/2026)

O fluxo de pré-treino agora deve gerar o orçamento BPE com o tokenizer efetivamente carregado e executar `scripts/preflight_strict_pretraining.py` antes da criação do otimizador. A validação exige:

- três revisões por arquivo, feitas por pessoas distintas e independentes do proprietário: conteúdo/edição/PII/terceiros, direitos brasileiros, e uso comercial/distribuição de checkpoint;
- cada revisão vinculada ao SHA-256 exato do texto limpo em `document_sha256`, igual a `reviewed_document_sha256` e ao hash do documento no manifesto;
- hash real do arquivo igual ao manifesto e splits por obra inteira/família;
- gênero literário informado por revisão documental, sem inferência automática; pelo menos três gêneros no treino;
- pelo menos quatro autorias literárias no treino, participação do autor dominante não superior a 50%, e autorias inéditas na validação e no teste;
- tokenizer byte-BPE v2, vocabulário 2.048, EOS 2.047 e orçamento de tokens medido por documento, incluindo EOS;
- escala mínima de 20 tokens de treino por parâmetro.

### Colunas adicionais de `rights_registry.tsv`

Os campos abaixo foram adicionados vazios de propósito. Eles não são assinaturas nem aprovações. Não preencher por inferência, não copiar `project_owner_confirmed` e não usar a mesma pessoa em duas funções.

- `genre`: gênero confirmado por revisão bibliográfica/conteúdo; manter vazio enquanto não verificado.
- Conteúdo: `content_reviewer_pseudonym`, `content_decision`, `content_review_date`, `content_evidence_ref`, `content_independent_from_project_owner`, `content_document_sha256`, `content_edition_integrity_verified`, `content_third_party_materials_reviewed`, `content_privacy_reviewed`.
- Direitos: `rights_reviewer_pseudonym`, `rights_decision`, `rights_review_date`, `rights_evidence_ref`, `rights_independent_from_project_owner`, `rights_document_sha256`, `rights_jurisdiction_brazil`, `rights_rights_verified`, `rights_training_permitted`, `rights_adaptation_permitted`.
- Comercial: `commercial_reviewer_pseudonym`, `commercial_decision`, `commercial_review_date`, `commercial_evidence_ref`, `commercial_independent_from_project_owner`, `commercial_document_sha256`, `commercial_model_training_permitted`, `commercial_commercial_use_permitted`, `commercial_checkpoint_distribution_permitted`.

Use `approved` somente quando houver evidência real para a função. Valores booleanos aceitos são `true` ou `yes`; os hashes devem ser o SHA-256 integral do arquivo exato revisado. `evidence_ref` deve apontar para um registro documental verificável. O código só valida a estrutura, a independência declarada e a vinculação de hashes; ele não autentica a identidade civil do revisor nem substitui avaliação jurídica humana.

### Resultado esperado no corpus atual

As 12 linhas históricas ainda identificam apenas a aprovação do proprietário; as 29 novas colunas de revisão e a coluna de gênero foram deixadas vazias. Portanto, o preflight deve bloquear o conjunto atual. Isso é intencional: nenhum dos três revisores independentes foi inventado ou presumido. O fluxo grava `preflight-strict-pretraining.json` e encerra antes da criação do otimizador, sem iniciar passos de treinamento nem alterar um checkpoint.


### Gate anterior ao tokenizer

Além do préflight final que mede o orçamento BPE, o motor agora executa `audit_source_readiness` imediatamente após carregar e separar os documentos, mas **antes** de chamar `ByteBPETokenizer.train`. Essa etapa inicial exige evidências independentes por hash, verifica se o texto carregado é idêntico ao arquivo UTF-8 revisado, confere splits/famílias, hash integral, diversidade de autores e gêneros e autorias inéditas nos holdouts. Se qualquer controle falhar, gera `preflight-source-readiness.json` e encerra sem aprender merges BPE, sem instanciar o otimizador e sem modificar checkpoint.

Somente depois dessa primeira etapa passar é permitido calcular o tokenizer; o segundo preflight então mede tokens reais, escala por parâmetro e todos os gates antes de `torch.optim.AdamW`. Os testes de integração verificam que registros owner-only bloqueiam o fluxo antes do tokenizer BPE e também antes do otimizador.
