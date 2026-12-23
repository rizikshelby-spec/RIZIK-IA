# BACH — trilha de expansão autorizada do pré-treinamento (23/12/2026)

## Estado da base ativa

O corpus autorizado já medido contém 1.676.586 tokens BPE de treino para 2.215.296 parâmetros (0,756823 token/parâmetro). O gate interno configurado pede 44.305.920 tokens de treino e diversidade por autoria/obra, concentração e autores inéditos em validation/test. O déficit atual é de 42.629.334 tokens. A medição não libera treinamento.

## Novo candidato de volume: Dataseek PT-BR gov/legal

Cartão do conjunto: https://huggingface.co/datasets/dataseek/ptbr-gov-legal

- Revisão imutável fixada para auditoria: fff8be02adc3826fcd016f2140d184442146d2cd.
- O cartão declara 935.685 registros, 5.960.061.397 caracteres e cerca de 1,32 bilhão de tokens estimados.
- A origem é mista: legalpt:<subdataset> e kaggle:legal-proceedings.
- O próprio cartão declara que o subconjunto eduagarcia/LegalPT_dedup carrega CC BY-SA na agregação e que essa obrigação se aplica aos registros provenientes dele.
- O cartão declara CC0 para obras federais oficiais, mas isso só pode ser aplicado a itens cuja natureza de ato oficial esteja comprovada na proveniência do próprio registro.
- O cartão também informa que o texto não passou por remoção de PII e que nomes, e-mails, telefones e URLs podem permanecer; não houve filtragem de segurança além de idioma e razão alfabética.

**Decisão:** não importar texto para o corpus ativo. A trilha de auditoria em scripts/auditar_dataseek_gov_legal.py percorre o dataset em streaming, contabiliza fontes, campos de metadados, domínios, divergência de n_chars, duplicação exata e indicadores de PII. Só grava agregados, hashes e contagens; não persiste texto, valores individuais de metadados, URLs completas ou IDs. Todos os registros continuam bloqueados:
- legalpt:*: quarentena por CC BY-SA herdada até revisão de compatibilidade/licença.
- kaggle:legal-proceedings: quarentena até prova de licença e cadeia de direitos por documento/processo.
- Fonte ausente/desconhecida: bloqueada.

Mesmo um registro com source conhecido não se torna automaticamente CC0. Precisamos provar que o documento é realmente ato oficial do Estado e excluir anexos, documentos de terceiros, dados pessoais, sigilo e material protegido incorporado.

## Outras trilhas licenciadas

### Mozilla Common Voice 26.0 — PT-BR

Ficha oficial: https://mozilladatacollective.com/datasets/cmruxo9ew00d3md07veethj6k

A ficha da versão 26.0 declara CC0-1.0, 3.762 frases/clipes de treino, 862 de validação e 427 de teste (aprox. 5h57 no conjunto completo). O uso autorizado precisa respeitar a restrição explícita de não tentar identificar falantes. Para o pré-treino textual da BACH, a ingestão proposta é somente o campo sentence de treino após confirmação do manifesto/hash do release; descartar áudio, client_id, sentence_id, idade, gênero, sotaque, variante e demais metadados. As frases curtas podem reforçar ortografia, vocabulário e pontuação, mas não substituem o volume de texto longo nem diálogos; o tamanho pequeno não resolve sozinho o déficit de escala.

### Corpus Carolina 2.0.1

Documentação: https://corpuscarolina.ime.usp.br/pt-br/docs

A documentação do projeto diz que há múltiplas licenças e que a licença individual está nos metadados de cada documento; o cabeçalho do Corpus tem CC BY-NC-SA 4.0. Portanto, não usar o corpus inteiro como se fosse CC BY 4.0 ou domínio público. Importar por documento, separar estritamente apenas licenças compatíveis com o uso pretendido, preservar autoria/proveniência/atribuição e deixar CC BY-SA, NC, ND, ausente ou ambígua em quarentena até decisão humana. A PR/rotina de importação já existente precisa manter a licença individual como gate de cada item.

### SciELO

Declaração oficial: https://www.scielo.org/pt-br/sobre-o-scielo/declaracao-de-acesso-aberto/

SciELO adota CC BY como padrão desde 2015, mas periódicos indexados anteriormente podem manter sua licença original; SciELO não assume os direitos autorais do conteúdo de cada artigo. A auditoria por artigo deve consultar ArticleMeta, conferir DOI/título, preservar a licença do documento e bloquear NC, ND, SA ainda não revisada, licença ausente/ambígua, conteúdo sensível e PII. Uma amostra favorável nunca autoriza automaticamente o restante da coleção.

## SFT humano

O lote OASST1/OASST2 importado tem 411 caminhos de conversas e 779 pares com preferência humana rank=0. Após deduplicação exata normalizada contra a base e entre pares, 141 exemplos pergunta/resposta são novos candidatos a SFT. Apenas chosen entra; rejected permanece fora.

O preflight encontrou 105 autores de respostas, mas um colaborador aparece em 391 de 450 árvores elegíveis. O relatório agregado encontrou 2 componentes no universo das árvores e apenas 1 família de autoria representada nos 552 exemplos preparados. Assim, ainda não há holdout independente seguro. Não remover autores automaticamente nem repartir árvores conectadas para forçar aprovação. O preparador retorna blocked_insufficient_author_clusters, sem criar sft/ ou holdout/.

## Avaliação após correção BPE

Com o mesmo checkpoint, ONNX, tokenizer, semente e os mesmos 31 IDs congelados:
- antes: 8/83 verificações e 0/31 casos completos;
- depois da segmentação BPE corrigida: 6/83 verificações e 0/31 casos completos;
- diferença: -2 verificações; nenhum caso passou.

Isso mede o efeito da representação do prompt, não aprendizagem. Os 31 casos continuam exclusivamente avaliação.

## Regra de liberação

Nenhum pré-treino/SFT até que: origem e licença estejam provadas por item; PII e terceiros sejam revisados; duplicações e famílias sejam tratadas; autoria/gênero/estrutura tenham diversidade suficiente; train/validation/test sejam disjuntos por origem, autoria, tarefa e estrutura; orçamento BPE real passe; preflight real termine sem bloqueios. Checkpoints anteriores permanecem imutáveis e cada novo experimento deve usar um diretório/identificador de candidato separado.
