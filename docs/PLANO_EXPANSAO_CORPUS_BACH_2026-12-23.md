# Aditivos de fontes em quarentena para a BACH — 23/12/2026

## Escopo desta branch

Esta branch complementa as frentes de expansão que já existem no repositório. Ela fica restrita a dois importadores candidatos e aos seus testes:

- Pirá 2.0 — perguntas PT-BR originais e respostas humanas validadas, em quarentena.
- Mozilla Common Voice Scripted Speech 26.0 PT-BR — somente sentenças textuais CC0, em quarentena.

A diversificação das obras Gutenberg e a coleta de diálogos humanos originais já têm trabalho dedicado:
- PR #150: auditoria real de escala e diversidade do corpus combinado.
- PR #155: novas obras de autores adicionais, workflow de preparação em quarentena e guia de contribuição humana com consentimento.
- PR #156: revisão documental, direitos e proposta de divisão por obras Gutenberg.

Não manter listas paralelas de livros, guias concorrentes de consentimento ou um segundo schema de intake. O pacote destas PRs deve ser revisado em conjunto, sem importar o mesmo material duas vezes.

## Estado numérico de partida

### SFT humano

A revisão OASST1/OASST2 fixada e autorizada para o experimento anterior gerou 411 caminhos de conversa e 1.038 mensagens elegíveis. Após a divisão externa, 329 caminhos permaneceram no grupo de treino; a divisão interna efetivamente usada pelo treinador produziu 263 conversas de treino, 31 de validação e 35 de teste. O treino interno teve 141.237 tokens-alvo assistant. Os 779 pares de preferência humana ficam num arquivo separado e não são conversas SFT adicionais.

O preflight atual exige, medido depois da divisão interna efetiva:
- pelo menos 500 conversas de treino;
- pelo menos 500.000 tokens-alvo assistant;
- pelo menos cinco categorias;
- pelo menos duas fontes com permissão de treino;
- holdouts externos de validação e teste com pelo menos 25 conversas cada;
- zero vazamento dos 31 casos e zero repetição dos hashes de experimentos reprovados.

Diferença mínima aritmética em relação ao último conjunto interno medido: +237 conversas e +358.763 tokens assistant. A quantidade real será recalculada depois da deduplicação e do split por famílias. Não copiar respostas nem relaxar filtros para atingir esses números.

### Pré-treino

A base anterior tem 2.215.296 parâmetros. O conjunto combinado medido tinha 1.676.586 tokens BPE de treino, aproximadamente 0,7568 token por parâmetro. O gate operacional atual do projeto é 20 tokens BPE por parâmetro, ou 44.305.920 tokens para essa arquitetura; faltam 42.629.334 tokens em relação a essa referência, antes de novas deduplicações. É uma heurística interna, não uma lei universal nem garantia de qualidade.

A auditoria anterior encontrou 88,26% dos caracteres literários de treino concentrados em Machado de Assis e ausência de autorias literárias inéditas nos holdouts. PR #150 foi criada para auditar o artefato real; PRs #155 e #156 preparam material adicional por obra e autoria, ainda sem permissão para treinar.

## Common Voice 26.0 PT-BR — suplemento de pré-treino, não SFT

O Mozilla Data Collective lista o pacote PT-BR Scripted Speech 26.0 sob CC0-1.0, com 5.051 clipes validados: 3.762 train, 862 dev e 427 test. O pacote é de sentenças lidas; não é diálogo de assistente e não deve entrar no SFT.

O importador desta branch:
- lê somente `train.tsv`, `dev.tsv` e `test.tsv` dentro do arquivo .tar.gz fornecido pelo responsável;
- exporta somente `sentence_id` e `sentence`;
- nunca extrai áudio nem exporta `client_id`, paths, idade, gênero, accents, variant ou outros metadados de locutor;
- interpreta a regra observada neste arquivo MDC PT-BR 26 como up_votes > 0 e down_votes == 0;
- remove PII óbvia por padrões, deduplica texto entre splits com prioridade test > validation > train, preserva o split oficial e registra SHA-256.

A saída continua em quarentena. Regex de PII é apenas uma triagem; não comprova que o texto esteja livre de informação pessoal ou sensível. Antes de qualquer uso será necessária inspeção humana estratificada, e a fonte continuará com permissões falsas até essa revisão.

**Dependência de aquisição:** o Mozilla Data Collective requer conta, aceite dos termos do dataset e credencial/API key para download programático; os datasets Common Voice não podem ser obtidos de espelhos de terceiros. Esta branch não contém a chave e não tentou contornar o fluxo oficial. O arquivo de 122,18 MB ainda precisa ser baixado pelo responsável no MDC e fornecido ao importador. A API documenta autenticação Bearer e criação de sessão de download: https://mozilladatacollective.com/api-reference/docs. Não colocar a chave de API no GitHub, no JSONL ou neste repositório.

A release Common Voice 28.0 foi anunciada em 15/12/2026 e abriu contribuição para PT-BR em Spontaneous Speech. Isso não prova que um pacote PT-BR espontâneo já esteja publicado no MDC. Não substituir a release 26.0 por uma versão presumida; verificar schema, arquivos e licença de uma nova release quando ela for realmente disponibilizada.

## Pirá 2.0 — candidato de Q&A humana, não diálogo SFT

O importador está fixado na revisão imutável `756f73c8a52e2b0fbdc8f42569e1e8c6f3865a49`. Usa somente `question_pt_origin` e `answer_pt_validate`, exige avaliação humana da pergunta e equivalência da resposta >=4, pergunta não genérica e `answer_in_text=1`. As flags decimais 0/1 do Parquet são interpretadas explicitamente.

O importador não carrega abstracts, traduções, paráfrases nem textos de apoio. Não os exporta nem armazena. Para controlar vazamento:
- registros ligados a artigos Scopus são agrupados pelo EID;
- registros de relatórios ONU compartilham uma única família, pois o schema público não fornece um identificador estável de relatório para cada linha;
- todos os colaboradores compartilham uma família de autoria anônima, pois o schema não oferece IDs individuais estáveis. Não se fabrica independência entre autores, tarefas ou splits.

O dataset informa 2.258 conjuntos de QA, mas a metodologia inclui 3.891 abstracts Scopus e 189 excertos de relatórios da ONU. O README do dataset declara licença CC BY 4.0 para o pacote, mas indica que o acesso Scopus usado para mineração de texto é voltado à pesquisa não comercial. Portanto, a licença geral não foi tratada como autorização automática para os textos-fonte ou para qualquer uso comercial. Os campos de Q&A ficam candidatos até confirmar por escrito os direitos desses campos, sua separação dos textos-base e a possibilidade de atribuição adequada.

**Pirá não é elegível para SFT nesta etapa.** Mesmo após resolver os direitos, os pares QA permanecem numa trilha científica separada até revisão humana e decisão sobre se sua forma é adequada para o papel assistant.

## Trabalho humano e diversidade já preparados nas outras PRs

- PR #155 é a referência para intake de diálogos humanos originais: consentimento explícito dos autores, pseudonimização, revisão independente, privacidade e divisão por famílias. O trabalho pessoa-pessoa não vira automaticamente user/assistant; somente respostas escritas por humanos para o papel assistant podem ser SFT. **Nenhum novo diálogo humano foi recebido ou aprovado nesta etapa.**
- PR #155 inclui um importador/workflow manual para cinco obras de autores adicionais. A execução de PR que passou no CI apenas testou o código; o workflow manual de download não foi disparado e nenhum dos cinco textos foi adquirido nesta etapa.
- PR #156 valida uma proposta de revisão de direitos e splits para 14 candidatos Gutenberg já catalogados. A execução do CI apenas validou o manifesto; não baixou novos textos, não liberou direitos e não aprovou o split.
- As duas propostas de split (#155 e #156) ainda precisam ser reconciliadas; seus holdouts diferem em algumas autorias. Não combinar automaticamente as duas partições.
- PR #150 mede escala BPE, autoria, gêneros, duplicações e holdouts no corpus real. O gate precisa ser ligado ao fluxo de pré-treino antes de criar o otimizador.

## Ordem obrigatória

1. Revisar PRs #150, #155 e #156; resolver os gates de direitos, diversidade, duplicação e escala sem importar duplicatas.
2. Para Common Voice, obter o arquivo exato do MDC, executar a preparação somente-texto e revisar amostras/PII. Deixar em quarentena até a decisão humana documentada.
3. Para Pirá, confirmar por escrito os direitos de reutilização dos campos Q&A, sua independência dos textos-base e a autoria/atribuição. Até lá, não promover e não usar em SFT.
4. Aumentar diálogos humanos originais via o intake da PR #155, com consentimento explícito, autores realmente independentes e revisão humana. Recalcular o split e os tokens-alvo depois da deduplicação.
5. Montar o corpus linguístico autorizado com splits por obra/autoria, medir BPE com tokenizer oficial e executar o auditor real de escala/diversidade antes de criar o otimizador.
6. Preparar a divisão SFT e executar o preflight real nos arquivos e hashes exatos. Se qualquer requisito falhar, parar.
7. Só após preflight aprovado, iniciar um SFT controlado com autorização explícita; preservar checkpoints e manter `published=false`.
8. Avaliar generalização em holdouts, diálogos multi-turn e tarefas inéditas.
9. Executar os 31 casos congelados somente como avaliação independente, nunca como treino, RAG ou fonte de exercícios. Fazer revisão humana e aprovar apenas o hash ONNX exato.

## Estado desta branch

- Foram adicionados importadores, workflows e testes de preparação/quarentena para Pirá e Common Voice.
- Os dois manifests candidatos mantêm `training_permission=false`, `commercial_use_allowed=false` e `legal_reviewed=false`.
- Nenhum arquivo destas fontes foi importado para o corpus ativo nesta branch; o arquivo Common Voice ainda precisa ser fornecido para a execução manual e o workflow Pirá é manual.
- PR #155 e PR #156 são os locais de referência para obras Gutenberg e diálogo humano.
- Nenhum pré-treino ou SFT foi iniciado; nenhum peso/checkpoint, benchmark ou estado de publicação foi alterado.
- PR #157: `Validar BACH Generative Core` passou na execução [51272416744](https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/51272416744), incluindo os testes dos dois importadores; `Testar fine-tuning próprio da BACH` passou na execução [51272416860](https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/51272416860). A validação geral BACH AI continua falhando na execução [51272416738](https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/51272416738), devido a `compareFractions` exportado sem definição em `intelligence.js`; é uma falha independente dos importadores.
- CI verde significa que os scripts passaram seus testes, não que as fontes foram adquiridas, revisadas ou liberadas.
