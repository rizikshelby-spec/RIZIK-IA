# Revisão parcial — O Alienista — 2026-12-22

Registro da decisão do revisor. Não libera arquivo, não altera o corpus ativo e não inicia treinamento.

## Decisão

- Revisor: Rizik
- Data: 2026-12-22
- Obra: O Alienista
- Autor: Machado de Assis
- Falecimento: 1908
- Texto: original em português, sem tradutor
- Evidência: user-authorization:2026-12-22

Rizik autoriza utilizar o texto original de O Alienista no treinamento da BACH AI, inclusive uso comercial e distribuição do modelo resultante, somente nos trechos efetivamente em domínio público. Material de terceiro só entra com autorização própria.

## Cópia conferida

Endereço indicado pelo revisor:

https://dominiopublico.mec.gov.br/download/texto/bv000231.pdf

O download direto devolveu HTTP 403. O revisor enviou em seguida o texto do arquivo. A leitura mostra a edição do NEAD da Universidade da Amazônia, com o cabeçalho repetido:

- Universidade da Amazônia
- NEAD – Núcleo de Educação a Distância
- Av. Alcindo Cacela, 287 – Umarizal, Belém – Pará
- www.nead.unama.br
- uvb@unama.br

O miolo narrativo recebido abre no Capítulo I, “De como Itaguaí ganhou uma casa de orates”, e a parte final fecha no Capítulo XIII, “Plus ultra!”, com a palavra FIM. Não há prefácio de outro crítico antes do capítulo I nem crédito da Nova Aguilar nessa cópia.

Ainda assim o arquivo não é o texto limpo de 1882:

- o cabeçalho institucional da UNAMA/NEAD repete-se em todas as páginas, com endereço, telefones e e-mail;
- há intervenção de edição, como em “buscando o 1 [Rio de Janeiro”;
- a ortografia já está misturada com formas modernas;
- cerca de 8.835 caracteres do meio não chegaram nesta leitura, então não há SHA-256 do arquivo inteiro.

## Arquivo não liberado

| Campo | Valor |
| --- | --- |
| Arquivo | bv000231.pdf |
| URL | https://dominiopublico.mec.gov.br/download/texto/bv000231.pdf |
| Edição lida | UNAMA / NEAD |
| training_permission | no |
| commercial_use_permission | no |
| checkpoint_distribution_permission | no |
| legal_reviewed | no |
| decision | hold |
| Motivo | cópia institucional, com material de terceiro e sem hash do arquivo completo |

## O que este registro não faz

- Não marca `training_permission`, `legal_reviewed` nem `commercial_use_allowed` no corpus.
- Não altera checkpoints, `artifacts/bach-chat/status.json` nem `avaliacao/aprovacao.json`.
- Não substitui as três revisões separadas de `docs/REVISAO_ITEM_A_ITEM_PRETREINO.md`.
- Não trata o cabeçalho da UNAMA como texto de Machado.
