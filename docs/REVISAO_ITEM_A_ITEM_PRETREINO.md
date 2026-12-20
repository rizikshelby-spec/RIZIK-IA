# Revisão item a item para pré-treinamento

O corpus preparado pelo Project Gutenberg permanece como candidato. A declaração de domínio público nos Estados Unidos e a data de falecimento do autor são pistas para revisão, não uma autorização automática para o projeto.

## Como registrar uma decisão

Use `corpus_candidatos/modelo_decisoes_revisao.csv`. Deve existir exatamente uma linha para cada `source_id` no manifesto gerado por `preparar_corpus_publico.py`.

Campos:
- `document_sha256`: hash exato do documento, copiado do manifesto.
- `rights_status`: somente `approved_public_domain` se a obra, edição e eventuais contribuições protegidas foram verificadas.
- `reviewer`, `review_date`, `notes`: responsável, data e justificativa documental.
- `personal_data_status`: `clear` somente após inspeção de dados pessoais.
- `third_party_status`: `clear` somente após verificar notas, imagens, prefácios, traduções e outros materiais de terceiros.

Qualquer ressalva bloqueia a geração do manifesto aprovado. O script não preenche decisões e não altera o manifesto original.

## Gerar o manifesto aprovado

Depois da revisão documental e da inspeção real dos arquivos:
```bash
python scripts/aplicar_revisao_public_domain.py \
  --manifest corpus_candidatos/fontes.json \
  --decisions corpus_candidatos/decisoes_revisao.csv \
  --out corpus-aprovado
```

O manifesto de saída registra os hashes e a revisão. Só então o artefato pode ser empacotado para o workflow de pré-treinamento. Não marque itens como aprovados apenas para destravar a execução.
