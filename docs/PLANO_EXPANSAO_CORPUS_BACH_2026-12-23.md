# Expansão controlada do corpus da BACH — 23/12/2026

## Decisão

A expansão deve gerar duas entregas independentes:

1. **Pré-treino linguístico:** textos longos, brasileiros e diversos, com permissão de treino/comercial comprovada por documento e divisão por autoria/obra.
2. **SFT conversacional:** diálogos efetivamente escritos ou revisados por humanos, com consentimento explícito de todos os autores e revisões de conteúdo separadas.

Uma fonte CC0 para sentenças não substitui diálogos. Uma licença de dataset não resolve automaticamente os direitos de cada texto-fonte nem identifica a autoria individual. Nenhum candidato listado aqui entra no corpus ativo antes de revisão humana e documental.

## Estado numérico de partida

### SFT humano

A revisão OASST1/OASST2 fixada e aprovada para o experimento anterior gerou 411 caminhos de conversa e 1.038 mensagens elegíveis. Após a divisão externa, 329 caminhos permaneceram no grupo de treino; a divisão interna efetivamente usada pelo treinador produziu 263 conversas de treino, 31 de validação e 35 de teste. O treino interno teve 141.237 tokens-alvo assistant. Os 779 pares de preferência humana ficam num arquivo separado e não são conversas SFT adicionais.

O preflight atual exige, medido **depois da divisão interna efetiva**:

- pelo menos 500 conversas de treino;
- pelo menos 500.000 tokens-alvo assistant;
- pelo menos cinco categorias;
- pelo menos duas fontes com permissão de treino;
- holdouts externos de validação e teste com pelo menos 25 conversas cada;
- zero vazamento dos 31 casos e zero repetição dos hashes de experimentos reprovados.

Diferença mínima aritmética em relação ao último conjunto interno medido: **+237 conversas** e **+358.763 tokens assistant**. Isso é apenas a diferença para os limites; a quantidade real necessária será recalculada depois da deduplicação e do split por famílias. Não se deve copiar respostas nem relaxar filtros para atingir esses números.

### Pré-treino

A base anterior tem 2.215.296 parâmetros. O conjunto combinado medido tinha 1.676.586 tokens BPE de treino, aproximadamente 0,7568 token por parâmetro. O gate operacional atual do projeto é 20 tokens BPE por parâmetro, ou 44.305.920 tokens para essa arquitetura; faltam 42.629.334 tokens em relação a essa referência, antes de quaisquer novas deduplicações. É uma heurística interna, não uma lei universal nem garantia de qualidade.

Além da escala, a auditoria anterior encontrou 88,26% dos caracteres literários de treino concentrados em Machado de Assis e ausência de autorias literárias inéditas nos holdouts. Portanto, aumentar só o número de caracteres ou repetir livros não resolve o problema.

## Novas fontes em preparação — nenhuma liberada

| Fonte | Trilha | Uso possível | Bloqueio atual |
|---|---|---|---|
| Mozilla Common Voice Scripted Speech 26.0 PT-BR | Pré-treino linguístico suplementar | Sentenças lidas e validadas pela comunidade; variedade lexical e ortográfica | CC0 confirmado, mas revisão de amostras/PII e qualidade ainda pendente; não é diálogo SFT |
| Pirá 2.0 | Q&A científico candidato | Perguntas originais em português e respostas validadas por participantes | Licença CC BY 4.0 declarada, mas a metodologia usa abstracts Scopus e excertos ONU; direitos dos campos QA e autoria individual precisam de confirmação |
| OASST1/OASST2 | SFT humano | Conversas PT-BR revisadas | As revisões já autorizadas foram consumidas; filtros não devem ser relaxados nem versões novas presumidas autorizadas |
| Contribuições originais de voluntários | SFT humano | Instruções, continuidade, raciocínio, matemática, programação, português, honestidade e ferramentas | Precisa consentimento escrito/registrado, pseudônimo estável, revisão de conteúdo e permissão comercial/de treinamento |
| Gutenberg/BNDigital por obra | Pré-treino | Romance, conto, ensaio, teatro, história e crônica | Fila de edição e direitos; nenhum novo item da fila abaixo foi aprovado por este documento |
| SciELO | Pré-treino científico | Prosa científica em PT-BR | A amostra de auditoria anterior aprovou 0/12; não importar até concordância de DOI/título/licença e revisão de PII por artigo |
| Dataseek livros/DOU | Pré-treino | Literatura e atos oficiais | Quarentena: revisão de direitos, proveniência e privacidade ainda não concluída |

### Common Voice 26.0

O catálogo atual do Mozilla Data Collective lista o pacote PT-BR Scripted Speech 26.0 sob CC0-1.0, com 5.051 clipes validados: 3.762 train, 862 dev e 427 test. O pacote de sentenças é suplemento pequeno. O importador desta branch lê apenas os TSVs e exporta somente `sentence_id` e `sentence`; descarta áudio, `client_id`, caminho, idade, gênero, accents e demais metadados. Deduplica texto entre partições mantendo a ocorrência de test antes de validation e train, para reduzir vazamento lexical. A revisão humana de amostras e PII continua necessária.

A release Common Voice 28.0 foi anunciada em 15/12/2026 e abriu contribuição para PT-BR em Spontaneous Speech, mas o catálogo verificado do MDC ainda lista o pacote Scripted Speech 26.0 para pt-BR, não um pacote de dados espontâneos PT-BR publicado. Quando houver uma versão PT-BR espontânea efetivamente publicada e com schema/licença verificados, ela deve ser avaliada separadamente; não se deve presumir que já está disponível.

### Pirá 2.0

O importador candidato está fixado numa revisão imutável. Ele usa apenas `question_pt_origin` e `answer_pt_validate`; exige avaliação humana da pergunta e equivalência da resposta ≥4, pergunta não genérica e `answer_in_text=1`. As flags decimais 0/1 do Parquet são interpretadas explicitamente. O importador não carrega abstracts, traduções, paráfrases nem textos de apoio; não os armazena.

O dataset informa 2.258 conjuntos de QA, mas a metodologia inclui 3.891 abstracts Scopus e 189 excertos de relatórios da ONU. O próprio README informa que o acesso Scopus usado para text mining é voltado à pesquisa não comercial. Por isso, a licença geral CC BY 4.0 não foi tratada como autorização automática para todos os textos-fonte. Os registros derivados dos dois relatórios da ONU são agrupados numa só família porque o schema público não traz identificador estável da fonte para cada linha; nenhum split independente é fabricado. O schema também não identifica os colaboradores individualmente, então todos os registros partilham uma família de autoria anônima. O pacote é **não elegível para SFT** até resolver direitos, autoria e revisão.

## Diversidade de obras: fila de auditoria, não lista de treino

A fila separada `docs/FILA_REVISAO_OBRAS_DIVERSAS_PTBR_2026-12-23.md` contém autores além dos já concentrados no corpus. Datas de morte servem só para triagem inicial. O art. 41 da Lei 9.610/1998 prevê 70 anos contados de 1º de janeiro do ano seguinte ao falecimento; coautoria, tradução, edição, notas, ilustrações, prefácios e materiais de terceiros exigem verificações próprias. Domínio público da obra original não aprova automaticamente a edição digital exata.

## Entrada de novos diálogos humanos

O guia `corpus_conversas/GUIA_CONTRIBUICOES_HUMANAS.md` define o intake. Cada fonte precisa de um identificador pseudônimo estável por colaborador, registro de permissão explícita, origem, licença, hash e revisor independente. Todos os diálogos do mesmo autor devem permanecer na mesma família de autoria para não vazar estilo de um colaborador entre treino e holdout. Identificadores de família devem representar tarefas/estruturas realmente relacionadas; não use a categoria genérica (por exemplo, “matemática”) como o mesmo `families.task` para todos os exemplos, pois isso conectaria o corpus inteiro numa única família.

Não coletar conversas privadas de WhatsApp/Discord ou outras pessoas sem consentimento de todos os participantes. Não importar PII, dados sensíveis, menores, material sigiloso, respostas geradas por modelos, paráfrases automáticas ou exemplos derivados dos 31 casos oficiais.

## Ordem obrigatória a partir daqui

1. Revisar direitos e qualidade de cada nova obra e cada fonte de diálogos; registrar evidência por item.
2. Adquirir Common Voice 26.0 pelo Mozilla Data Collective e executar o importador somente-texto; a saída continua em quarentena até amostragem.
3. Executar o importador Pirá somente como candidato; não promover os registros sem análise jurídica/autoria e aprovação humana.
4. Receber novos diálogos originais de colaboradores que deram consentimento, aumentar diversidade de autores e tarefas, revisar e deduplicar.
5. Preparar corpus linguístico combinado com splits por obra/família/autoria, e ligar o auditor de diversidade/escala ao workflow de pré-treino **antes** de criar o otimizador.
6. Treinar uma nova base isolada apenas quando o corpus passar direitos, diversidade, deduplicação e escala; avaliar continuações em autores/textos nunca vistos.
7. Preparar a divisão SFT humana e rodar o preflight real com os arquivos e hashes exatos. Se qualquer requisito falhar, parar.
8. Só depois executar um SFT controlado com autorização explícita e um único candidato; exportar ONNX, comparar numericamente com PyTorch e preservar o candidato como não publicado.
9. Avaliar generalização em holdouts, diálogos multi-turn e tarefas independentes.
10. Executar os 31 casos congelados uma única vez no candidato final, sem os usar para treino, RAG ou geração de exercícios. Fazer revisão humana e aprovar apenas o hash ONNX exato.

## Estado desta branch

- Os importadores Pirá e Common Voice e seus testes estão sendo adicionados em branch separada.
- Os dois manifestos de novas fontes permanecem com `training_permission=false`, `commercial_use_allowed=false` e `legal_reviewed=false`.
- Nenhuma nova obra foi aprovada, nenhum corpus ativo foi substituído, nenhum checkpoint foi alterado e nenhum SFT foi iniciado.
- A conclusão do CI valida os scripts; não significa que a fonte foi adquirida, revisada ou liberada.
