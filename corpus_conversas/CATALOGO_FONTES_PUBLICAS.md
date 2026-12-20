# Catálogo de fontes públicas para a BACH

Atualizado em 20/12/2026. Este catálogo distingue disponibilidade pública de autorização efetiva para treino. Uma licença declarada pelo publicador não substitui a revisão humana exigida pelo projeto.

## Fontes candidatas: OASST1 e OASST2

### OASST1

- Dataset: https://huggingface.co/datasets/OpenAssistant/oasst1
- Revisão imutável: fdf72ae0827c1cda404aff25b6603abec9e3399b
- Licença declarada: Apache-2.0.
- Arquivo pronto para exportação: 2023-04-12_oasst_ready.messages.jsonl.gz
- SHA-256: 286a6e9a5a413b3272ae9c0b5a20d327983dea1c24342ae28cb244a6da65185c
- A documentação descreve 10.364 árvores e 88.838 mensagens na exportação pronta.

### OASST2

- Dataset: https://huggingface.co/datasets/OpenAssistant/oasst2
- Revisão imutável: 2816f8648c217d06f500f6033da32a8d643433c8
- Licença declarada: Apache-2.0.
- Arquivo pronto para exportação: 2023-11-05_oasst2_ready.messages.jsonl.gz
- SHA-256: a9f240c4c77aa1378364f70d37e753c07ba284e247b019d700e1947a0e5da751
- A documentação descreve 13.854 árvores e 135.174 mensagens na exportação pronta; 2.699 mensagens dessa exportação estão marcadas como pt-BR.

### Filtros e limites

O importador scripts/importar_oasst_ptbr.py:
1. Usa revisões fixas, arquivos de exportação prontos e SHA-256 esperado para cada conjunto.
2. Reconstrói cada caminho de árvore sem misturar respostas alternativas.
3. Exige pt-BR, revisão positiva, mensagem não excluída, origem não sintética e estado ready_for_export.
4. Interpreta os rótulos de moderação tanto no formato JSONL nativo quanto no formato de vetores usado por Arrow/Pandas; exclui PII, spam, conteúdo impróprio, discurso de ódio, sexualidade, violência e falha de tarefa.
5. Exclui mensagens com indicadores elevados do Detoxify.
6. Preserva IDs públicos das mensagens para rastreabilidade, mas não exporta IDs individuais de usuários.
7. Grava somente em corpus_conversas/candidatos/openassistant_ptbr/, com permissões de treinamento, uso comercial e revisão jurídica desativadas.

As contagens divulgadas pelos datasets descrevem as exportações completas, não a quantidade que passará pelos nossos filtros. Não há ainda uma quantidade final aprovada para treino. Os artefatos candidatos permanecem em quarentena até inspeção humana, revisão de direitos e aprovação documentada.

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
