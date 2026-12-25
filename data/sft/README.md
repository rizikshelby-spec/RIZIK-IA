# Pacote de fontes SFT — caminho solo

Este diretório é o manifesto do ajuste conversacional separado do pré-treino.

## Fontes incluídas
- `gigaverbo-v3-sft-general.jsonl`: Apache-2.0, revisão fixa e SHA-256 em `fontes.json`; manter aviso Apache-2.0. Origem sintética gerada por modelo está explicitamente registrada. Só respostas com até 70 palavras.
- `gigaverbo-v3-sft-instruct.jsonl`: mesmas condições, hash próprio e limite de 70 palavras.
- `dialogos-originais-ptbr.jsonl`: 500 diálogos originais do PR #345, Apache-2.0 confirmada pelo proprietário; arquivo incluído aqui e hash original em `fontes.json`.

## Preparação do Dataset de entrada do Kaggle
Ao criar/atualizar o Dataset de entrada, preserve a estrutura:
```
data/
  sft/
    fontes.json
    dialogos-originais-ptbr.jsonl
    gigaverbo-v3-sft-general.jsonl
    gigaverbo-v3-sft-instruct.jsonl
```
Os dois arquivos GigaVerbo devem ser produzidos pelo pipeline do caminho solo na revisão fixa `ef89c537554c59325974e2a73767fe5cb1460564` e devem corresponder exatamente aos SHA-256 no manifesto. Se os arquivos não estiverem presentes ou o hash divergir, cada fonte é registrada como excluída; fontes licenciadas e válidas não são bloqueadas por uma fonte reprovada. Se restarem menos de duas fontes válidas, o SFT não inicia.

## Exclusões
- GigaVerbo system, rewriting, summarization e translation: fora desta mistura.
- OASST1/OASST2: fora até filtros de privacidade/qualidade e separação de clusters estarem aprovados.
- Corpus de 232 diálogos legado, PR #349 e demais fontes reprovadas/padronizadas sem conferência: fora.
- Candidato corrigido: não incluído enquanto não houver arquivo final, hash e auditoria de aberturas aprovada. A entrada pendente no manifesto serve apenas para registrar o motivo de exclusão.

## Histórico
O registro de 44 documentos, 132 slots e 0 pareceres independentes concluídos permanece histórico. O caminho solo não exige parecer independente e não cria pareceres fictícios.
