# Proveniência e promoção de candidatos BACHGPT

## Regra

Um candidato conversacional só pode ser publicado quando o gate automático e a revisão humana vinculada ao hash ONNX aprovarem **o mesmo artefato**, treinado com **o mesmo corpus e o mesmo manifesto de permissões que continuam vigentes**.

## Registro durante o treinamento

`treinar_conversas.py` grava no manifesto do candidato:

- `dataset_sha256`: hash dos bytes exatos de `corpus_conversas/conversas.jsonl`;
- `source_manifest_sha256`: hash dos bytes exatos de `corpus_conversas/fontes.json`;
- `training_source_ids`: IDs de todas as fontes efetivamente usadas;
- `training_sources`: IDs, licenças e confirmação de permissão de treinamento no momento do treinamento.

O treinamento é interrompido quando a permissão de qualquer fonte usada está ausente ou revogada.

## Regra de publicação

`avaliacao/publication_gate.py` compara o candidato com os arquivos atuais do repositório. A publicação é bloqueada quando:

- o hash do corpus mudou;
- o hash do manifesto de fontes mudou;
- uma fonte atualmente usada não tem `training_permission: true`;
- os IDs das fontes não correspondem ao conjunto do candidato;
- o hash ONNX não corresponde ao benchmark e à aprovação humana;
- o gate automático, a exportação ou a revisão humana não foram aprovados.

Isso impede que um artefato antigo, treinado com uma versão anterior dos dados, seja publicado depois que os dados ou suas permissões mudarem.

## Avaliação não é publicação

O benchmark pode preservar um candidato reprovado como artefato de auditoria. O gate de publicação permanece independente e exige a proveniência exata e a autorização humana. O fluxo não inicia treinamento nem altera pesos automaticamente.
