# Catálogo de fontes públicas para a BACH

Atualizado em 20/12/2026. Este catálogo distingue disponibilidade pública de autorização efetiva para treino. Uma licença declarada pelo publicador não substitui a revisão humana exigida pelo projeto.

## Fonte candidata: OASST1

- Dataset: https://huggingface.co/datasets/OpenAssistant/oasst1
- Revisão imutável consultada: `fdf72ae0827c1cda404aff25b6603abec9e3399b`
- Licença declarada na página: Apache-2.0.
- Natureza declarada: conversas humanas, colaborativas e anotadas por revisores.
- Idioma: a página informa 2.969 mensagens em português do Brasil entre 35 idiomas.
- Estrutura: árvores com `parent_id`, `message_id`, `message_tree_id`, função `prompter`/`assistant`, revisão, exclusão e sinalizador `synthetic`.

O importador `scripts/importar_oasst_ptbr.py` é deliberadamente conservador. Ele:
1. Fixa a revisão acima, não usa a branch mutável `main`.
2. Reconstrói caminhos separados de cada árvore; não mistura respostas alternativas.
3. Exige `lang=pt-BR`, `review_result=true`, `deleted=false`, `synthetic=false` e estado `ready_for_export`.
4. Descarta linhas com sinalização elevada de moderação.
5. Não exporta IDs individuais de usuários.
6. Grava os registros apenas em `corpus_conversas/candidatos/oasst1_ptbr/`, com `training_permission=false`.

A quantidade final de mensagens/caminhos elegíveis só pode ser afirmada depois da execução do importador. O número 2.969 é a contagem de mensagens PT-BR publicada no cartão do dataset, não uma contagem de exemplos aprovados pelo nosso filtro.

## Fontes avaliadas e não selecionadas

| Fonte | Licença declarada | Motivo para não entrar no treino agora |
|---|---|---|
| [Instruct-Aira v3](https://huggingface.co/datasets/nicholasKluge/instruct-aira-dataset-v3) | Apache-2.0 | 50 mil conversas PT; o cartão descreve respostas geradas a partir de modelos já ajustados. Sintético não elegível pela política atual. |
| [TalkEx PT-BR](https://huggingface.co/datasets/paulohenriquevn/talkex-augmented-pt-br) | Apache-2.0 | O próprio cartão informa 1.444 conversas sintéticas entre 2.120; a parte dita original ainda requer reconciliação de proveniência antes de qualquer seleção. |
| [ReDial PT-BR](https://huggingface.co/datasets/matheusrdgsf/re_dial_ptbr) | MIT | Diálogos de recomendação traduzidos por um modelo; a tradução sintética não atende à regra atual de dados humanos. |
| [SemFence PT-BR Sentences](https://huggingface.co/datasets/semfence/ptbr-sentences) | CC-BY-4.0 | Frases de diversas origens, incluindo linhas declaradas como geradas por Qwen; não é um conjunto de diálogos e a licença agregada não basta para aprovar cada origem. |
| [Mozilla Common Voice 27.0 — português](https://mozilladatacollective.com/datasets/cmu5wui2w00e8nq07idithpm6) | CC0-1.0 | Conjunto de áudio/ASR, não diálogos de assistente. Deve ser avaliado separadamente para uma futura tarefa de voz e respeitar a restrição de não identificar locutores. |

## Gate obrigatório

Nenhuma fonte deste catálogo é automaticamente promovida. Para treinamento, o manifesto precisa ser revisado por uma pessoa responsável, com licença/atribuição, permissões comercial e de treinamento, data, proveniência e notas registradas. A etapa de aquisição não altera `corpus_conversas/conversas.jsonl`, não inicia treinamento e não publica pesos.
