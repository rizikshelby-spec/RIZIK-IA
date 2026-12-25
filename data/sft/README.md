# Payloads conversacionais para SFT — caminho solo

Este diretório contém arquivos de dados, não um segundo manifesto de aprovação.

A única autoridade de elegibilidade é o `fontes.json` principal, anexado como entrada do Kaggle e processado pelo portão solo. Esse manifesto deve conter, por fonte, ID, caminho relativo ao corpus principal, split, uso `sft`, licença Apache-2.0 com evidência, obrigação, hash SHA-256, uso comercial e estado fora de quarentena/reprovação.

## Payloads permitidos nesta rodada

- GigaVerbo v3 `general-no-reasoning`: Apache-2.0, revisão fixa `ef89c537554c59325974e2a73767fe5cb1460564`; apenas respostas de até 70 palavras.
- GigaVerbo v3 `instruct-no-reasoning`: Apache-2.0, mesma revisão; apenas respostas de até 70 palavras.
- 500 diálogos originais PT-BR do PR #345: Apache-2.0 confirmada pelo proprietário; origem sintética explicitamente registrada.

Os IDs e hashes efetivos são lidos do manifesto principal. Nenhum hash ou autorização é copiado deste README para liberar uma fonte.

## Preparação do Dataset de entrada do Kaggle

Anexe os payloads na estrutura indicada pelos caminhos do `fontes.json` principal, por exemplo:

```
BACH_CORPUS/
  fontes.json
  sft/
    gigaverbo-v3-sft-general.jsonl
    gigaverbo-v3-sft-instruct.jsonl
    dialogos-originais-ptbr.jsonl
```

Os arquivos GigaVerbo devem corresponder exatamente à revisão e ao SHA-256 do manifesto. Cada fonte é verificada individualmente. Arquivo ausente, hash divergente, fonte fora da allowlist, divisão inválida ou fonte bloqueada recebe motivo em `excluded_sources`; não é convertido em aprovação e não bloqueia as demais fontes elegíveis. O notebook não procura nem exige `data/sft/fontes.json` ou outro manifesto SFT separado.

## Exclusões explícitas

- GigaVerbo system, rewriting, summarization e translation.
- OASST1/OASST2.
- Corpus legado de 232 diálogos, PR #349 e material reprovado/padronizado sem conferência.
- Candidato corrigido ainda sem arquivo final, hash e auditoria de repetição aprovada.

O registro histórico de 44 documentos, 132 slots e 0 pareceres concluídos permanece intacto. Não são criados pareceres fictícios nem exigidos pareceres independentes adicionais para o caminho solo.
