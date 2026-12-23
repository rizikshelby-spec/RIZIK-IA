# BACH — trilha de expansão autorizada do pré-treinamento (23/12/2026)

## Estado da base ativa

O corpus autorizado já medido contém 1.676.586 tokens BPE de treino para 2.215.296 parâmetros (0,756823 token/parâmetro). O gate interno configurado pede 44.305.920 tokens de treino e diversidade por autoria/obra, concentração e autores inéditos em validation/test. O déficit atual é de 42.629.334 tokens. A medição não libera treinamento.

## Novo candidato de volume: Dataseek PT-BR gov/legal

Cartão e revisão auditada: <https://huggingface.co/datasets/dataseek/ptbr-gov-legal/commit/fff8be02adc3826fcd016f2140d184442146d2cd>.

- Revisão imutável: `fff8be02adc3826fcd016f2140d184442146d2cd`.
- Auditoria streaming completa: 935.685 linhas.
- Tags observadas: `acordaos_tcu` 370.622; `datastf` 297.961; `iudicium_textum` 152.252; `mlp_pt_BRCAD-5` 114.850.
- Não foi observada nenhuma linha com a tag Kaggle nesta revisão; todas as quatro tags observadas identificam subconjuntos do `eduagarcia/LegalPT_dedup`.
- Contagem de caracteres `n_chars`: zero divergências; duplicações exatas de texto: zero no scanner aplicado.
- Metadados exportados em `meta_json`: apenas campos de deduplicação; não há autoria, título, edição, URL ou identificador bibliográfico do item nesse campo.
- Regex sinalizou 27.575 possíveis CNPJs, 6.258 possíveis CPFs e 744 possíveis telefones. São alertas automáticos, não confirmações; as categorias podem se sobrepor.

O cartão agregado declara CC0 para atos oficiais federais, mas também declara que o subconjunto LegalPT_dedup carrega CC BY-SA na agregação e que essa obrigação se aplica às linhas oriundas dele. Como as quatro tags observadas são subconjuntos LegalPT, todas permanecem bloqueadas por ora. A classificação anterior inicial como “origem desconhecida” foi corrigida para “LegalPT — CC BY-SA herdada no agregado”; o relatório de auditoria atualizado vai registrar esse mapeamento. Não apareceu evidência por linha suficiente para separar material efetivamente oficial do Estado de documentos de terceiros, nem metadados individuais que permitam revisar autoria/edição ou licença específica.

**Decisão:** não importar texto para o corpus ativo. O auditor percorre o conjunto em streaming, calcula hashes e flags em memória e grava apenas agregados, nomes de chaves, tags de origem, contagens e hosts (não valores de metadados, URLs completas, IDs ou trechos). As 935.685 linhas permanecem com `training_permission=false`, `commercial_use_allowed=false`, `legal_reviewed=false` e `approved_rows=0`.

Mesmo um item originado de uma fonte pública não se torna automaticamente CC0: precisamos comprovar que é ato oficial protegido/não protegido no sentido correto, identificar origem e edição, excluir anexos/documentos de terceiros, dados pessoais, sigilo e material protegido incorporado, e revisar obrigações CC BY-SA antes de qualquer utilização.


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

O importador mais recente, com revisões OASST1/OASST2 fixadas, preparou 411 caminhos de conversa e 779 pares com preferência humana `rank=0`. Após deduplicação exata normalizada contra a base e entre pares, 141 exemplos pergunta/resposta escolhidos são novos candidatos; apenas `chosen` é considerado e `rejected` não entra no SFT.

A seleção global encontrou 277 árvores com alvos assistant, 63 autores de respostas e 665 mensagens assistant supervisionáveis. As árvores estão conectadas em apenas cinco componentes de autoria (o maior contém 273 árvores; o principal colaborador aparece em 184). O splitter exige pelo menos nove componentes independentes, três por partição. Resultado do preflight: `blocked_insufficient_author_clusters`, sem criar `sft/` ou `holdout/` e sem treinar.

A simulação diagnóstica de limite por autor não é aplicada à base. Teto 2 árvores/autor deixa 57 alvos; teto 3 deixa 75; teto 5 deixa 99; teto 10 deixa 148; teto 20 deixa 215, de 665 alvos. Isso demonstra a troca entre independência e escala; a alternativa correta é ampliar diálogos humanos autorizados de outros autores, não retirar pessoas silenciosamente ou quebrar árvores conectadas.


## Avaliação após correção BPE

Com o mesmo checkpoint, ONNX, tokenizer, semente e os mesmos 31 IDs congelados:
- antes: 8/83 verificações e 0/31 casos completos;
- depois da segmentação BPE corrigida: 6/83 verificações e 0/31 casos completos;
- diferença: -2 verificações; nenhum caso passou.

Isso mede o efeito da representação do prompt, não aprendizagem. Os 31 casos continuam exclusivamente avaliação.

## Regra de liberação

Nenhum pré-treino/SFT até que: origem e licença estejam provadas por item; PII e terceiros sejam revisados; duplicações e famílias sejam tratadas; autoria/gênero/estrutura tenham diversidade suficiente; train/validation/test sejam disjuntos por origem, autoria, tarefa e estrutura; orçamento BPE real passe; preflight real termine sem bloqueios. Checkpoints anteriores permanecem imutáveis e cada novo experimento deve usar um diretório/identificador de candidato separado.
