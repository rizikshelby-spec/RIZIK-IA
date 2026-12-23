# Catálogo de fontes públicas para a BACH

Atualizado em 21/12/2026. Este catálogo distingue disponibilidade pública de autorização efetiva para treino. Uma licença declarada pelo publicador não substitui a revisão humana exigida pelo projeto.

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
7. Grava somente em corpus_conversas/candidatos/openassistant_ptbr/ e preserva manifesto de fontes, hashes, revisão e aviso de atribuição.

Em 21/12/2026, o responsável do projeto autorizou explicitamente as revisões imutáveis OASST1/OASST2 indicadas acima para SFT experimental da BACH, após verificação interna da Apache-2.0 e dos controles de privacidade. Isso não é parecer jurídico externo e não se estende a outras versões/datasets. O importador gerou 411 caminhos e 1.038 mensagens elegíveis. Na divisão independente, 329 caminhos ficaram no conjunto de treino, 37 na validação e 45 no teste; o SFT usa 263/31/35 dentro da partição de treino. Os dois candidatos foram avaliados, mas reprovados no benchmark e não podem ser publicados.

## Fontes avaliadas e não selecionadas

| Fonte | Licença declarada | Motivo para não entrar no treino agora |
|---|---|---|
| [Instruct-Aira v3](https://huggingface.co/datasets/nicholasKluge/instruct-aira-dataset-v3) | Apache-2.0 | 50 mil conversas PT; o cartão descreve respostas geradas a partir de modelos já ajustados. Sintético não elegível pela política atual. |
| [TalkEx PT-BR](https://huggingface.co/datasets/paulohenriquevn/talkex-augmented-pt-br) | Apache-2.0 | 1.444 de 2.120 conversas foram geradas por Claude. As 676 restantes vêm de RichardSakaguchiMS, cujo cartão e artigo do autor também declaram que todo o dataset de 944 conversas é sintético/gerado por LLM. Excluir tudo do SFT humano. |
| [SAUDADE-SFT](https://huggingface.co/datasets/amalia-llm/SAUDADE-SFT) | Apache-2.0 | 292 mil diálogos sintéticos em português europeu (pt-PT); não atende à política de dados humanos nem ao alvo pt-BR. |
| [Brazilian Customer Service Conversations](https://huggingface.co/datasets/RichardSakaguchiMS/brazilian-customer-service-conversations) | Apache-2.0 | O próprio cartão do publicador declara explicitamente que as 944 conversas são sintéticas, geradas por LLM; não usar no SFT. |
| [C-ORAL-BRASIL II / TalkBank](https://talkbank.org/ca/access/C-ORAL-BRASIL-II.html) | CC BY-NC-SA 4.0 (TalkBank) | Excluído de treinamento/inclusão em LLM: as regras oficiais do TalkBank proíbem o uso em produtos comerciais e em large language models. A disponibilidade pública do corpus não concede exceção para treinar a BACH. |
| [Atos de Fala PT-BR](https://huggingface.co/datasets/lucianfialho/atos-de-fala-ptbr-dataset) | CC-BY-4.0 declarado | 5.090 exemplos de texto anotado por span, não pares de instrução/resposta. Pode servir a tarefas de avaliação/classificação após confirmar a proveniência original e a licença, mas não deve ser transformado em respostas de assistente. |
| [ReDial PT-BR](https://huggingface.co/datasets/matheusrdgsf/re_dial_ptbr) | MIT | Diálogos de recomendação traduzidos por um modelo; a tradução sintética não atende à regra atual de dados humanos. |
| [SemFence PT-BR Sentences](https://huggingface.co/datasets/semfence/ptbr-sentences) | CC-BY-4.0 | Frases de diversas origens, incluindo linhas declaradas como geradas por Qwen; não é um conjunto de diálogos e a licença agregada não basta para aprovar cada origem. |
| [Mozilla Common Voice — sentenças PT-BR](https://common-voice.github.io/common-voice-docs/en/datasets/) | CC0-1.0 | Texto de sentença é suplemento de pré-treino linguístico, não diálogo de assistente. Excluir áudio, IDs de locutores e metadados demográficos; fixar release e verificar termos. |

## Gate obrigatório

Nenhuma fonte deste catálogo é automaticamente promovida. Para treinamento, o manifesto precisa ser revisado por uma pessoa responsável, com licença/atribuição, permissões comercial e de treinamento, data, proveniência e notas registradas. A etapa de aquisição não altera `corpus_conversas/conversas.jsonl`, não inicia treinamento e não publica pesos.


## Expansão controlada — Common Voice e diálogos humanos originais (23/12/2026)

### Common Voice PT-BR: novas versões verificadas

A Mozilla anunciou em 15/12/2026 o Common Voice Scripted Speech 28.0 e Spontaneous Speech 6.0. O português brasileiro foi aberto pela primeira vez na modalidade Spontaneous Speech 6.0. As versões são distribuídas pelo Mozilla Data Collective; datasets de idioma são CC0, mas a licença exibida no pacote exato precisa ser conferida. A documentação também proíbe tentar identificar participantes.

- **Scripted Speech 28.0 — pt-BR:** candidato a suplemento de pré-treino textual. Importar apenas a coluna de sentença de `validated.tsv`; deixar de fora áudio, caminho de áudio, IDs de locutor/cliente e metadados demográficos.
- **Spontaneous Speech 6.0 — pt-BR:** candidato a texto de fala natural. Só considerar transcrições explicitamente marcadas como transcritas e validadas por pessoas no pacote baixado. A quantidade específica de linhas pt-BR ainda precisa ser medida; não estimar volume com base nos números globais da release.
- Nenhuma dessas modalidades equivale a diálogo multi-turno usuário/assistente. Não usar como SFT. Não integrar áudio nem outro motor de transcrição.

Fontes oficiais: [anúncio da release de 15/12/2026](https://discourse.mozilla.org/t/common-voice-scripted-speech-v28-0-and-spontaneous-speech-v6-0-released/150781), [datasets e acesso pelo Mozilla Data Collective](https://common-voice.github.io/common-voice-docs/en/datasets/), [direitos e CC0](https://common-voice.github.io/common-voice-docs/en/datasets/data-rights/).

### Expandir SFT sem fabricar diálogos

OASST1/OASST2 PT-BR continuam sendo as fontes públicas já importadas e autorizadas para o experimento atual: 411 caminhos e 1.038 mensagens elegíveis, com 779 pares de preferência mantidos em arquivo separado. Os pares de preferência não são exemplos SFT.

A busca por novas bases públicas não encontrou outra fonte que possa ser promovida automaticamente: alternativas conhecidas incluem conversas sintéticas, dados não conversacionais, conteúdo traduzido por modelo ou licenças incompatíveis. A trilha nova, portanto, será **contribuição voluntária original**, não raspagem de mensagens privadas:

1. Cada diálogo deve ser escrito originalmente por pessoas, com pelo menos dois autores adultos, e cada mensagem deve apontar para um pseudônimo.
2. Cada autor assina/aceita CC BY 4.0 e o escopo explícito de treinamento, uso comercial, adaptação e distribuição de checkpoints. O registro de consentimento fica fora do corpus; apenas a referência privada e o SHA-256 entram no manifesto.
3. Um revisor humano independente verifica autoria, licença, ausência de conteúdo de terceiros e privacidade.
4. Conversas da mesma família, prompts repetidos e autores não podem atravessar treino, validação e teste.
5. Os 31 casos do benchmark são proibidos nesta trilha, mesmo que alguém queira usá-los como exemplos.

O validador `scripts/auditar_dialogos_humanos_ptbr.py` apenas audita um pacote candidato isolado. Ele não cria `conversas.jsonl` de treino, não integra ao OASST, não altera checkpoints e não inicia SFT. Todo novo lote continua sem permissão de treinamento até uma aprovação de projeto separada.
