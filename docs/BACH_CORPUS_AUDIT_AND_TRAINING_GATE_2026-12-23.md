# BACH — auditoria do corpus e bloqueios de treinamento (2026-12-23)

## Decisão de segurança

O cérebro permanece o Transformer próprio BACHGPT, sem Qwen3, Gemini ou outro modelo de inferência. Checkpoints anteriores permanecem preservados. Os 31 casos em `avaliacao/casos.jsonl` permanecem congelados e não são lidos pelo preparador de SFT; só o executor do benchmark os lê.

## Correção BPE já integrada

A PR #152 foi integrada em 23/12/2026. SFT, prévias, benchmark e runtime usam agora fronteiras BPE consistentes entre marcadores de turno e conteúdo. Os testes de fine-tuning, núcleo generativo, runtime do site e validação geral passaram no commit da PR. Isso corrige uma divergência de representação; não prova, por si só, que o modelo já compreende instruções.

## Auditoria de pré-treinamento autorizado

O artefato de preparação combinada aprovado contém:
- 12 obras do Project Gutenberg e 11 atos oficiais do Portal da Legislação;
- 23 documentos integrais, separados por documento: 19 treino, 2 validação, 2 teste;
- 5.220.591 caracteres no treino, 369.822 na validação e 306.900 no teste;
- 1.676.586 tokens BPE v2 no treino, 120.331 na validação e 107.843 no teste;
- nenhuma alteração no corpus ativo ou em checkpoints durante a preparação;
- Lei 11.340/2006 explicitamente excluída.

Com 2.215.296 parâmetros, o treino atual tem **0,756823 tokens por parâmetro**, equivalente a **3,784%** da referência interna de 20 tokens por parâmetro. Para atingir essa referência, seriam necessários 44.305.920 tokens BPE de treino — cerca de 26,4 vezes o volume atual.

A referência de 20 tokens/parâmetro é uma regra de escala do próprio workflow, não uma lei universal de qualidade. Mesmo assim, está configurada como bloqueio explícito de pré-treino. Portanto, não a contornamos aumentando apenas os passos ou repetindo os mesmos documentos.

Limitação adicional: 11 das 12 obras literárias aprovadas são de Machado de Assis. A coleção tem diversidade temática restrita e não representa português brasileiro contemporâneo de forma suficiente.

## Fontes que continuam em quarentena

- O lote de 14 obras brasileiras importadas para revisão de direitos tem `training_permission=false`, `commercial_use_allowed=false` e `legal_reviewed=false`. Não usar no pré-treino até revisão por obra/edição, tradutor, notas, elementos de terceiros, prazo legal brasileiro e aprovação humana registrada.
- O catálogo Dataseek PT-BR continua bloqueado: o próprio projeto registrou lacunas de remoção de dados pessoais e incertezas sobre direitos de origem subjacentes. CC0 declarado pelo agregador não substitui revisão item a item.
- OPUS CAPES, SciELO, eduCAPES e Jabuticaba permanecem candidatos ou bloqueados conforme licença e direitos de cada item. A simples disponibilidade pública não é autorização.

## Common Voice 26.0 — candidata linguística, ainda não ingerida

O catálogo agora fixa a versão Mozilla Common Voice Scripted Speech 26.0 — Brazilian Portuguese, release de 21/07/2026, dataset ID `cmruxo9ew00d3md07veethj6k`, CC0-1.0. O cartão do release indica 3.762 clips de treino, 862 de validação e 427 de teste (aprox. 5h57).

Escopo potencial: somente o campo textual `sentence` do split train, após confirmar a licença/manifesto e o hash do release. Excluir todo áudio, IDs de falantes, `client_id`, idade, sexo, sotaque e demais metadados pessoais/demográficos. O acesso é pelo Mozilla Data Collective. Nenhum arquivo foi baixado, nem qualquer sentença foi aprovada ou treinada nesta etapa; as permissões continuam falsas. Sentenças curtas ajudam variedade ortográfica e lexical, mas não substituem diálogos, conhecimento longo ou raciocínio.

## Principal trilha de expansão: Corpus Carolina 2.0.1

O Corpus Carolina é a melhor trilha volumétrica a auditar em seguida: a documentação do projeto descreve aproximadamente 830 milhões de tokens e 2 milhões de textos, com taxonomias de Judiciário, Legislativo, obras de domínio público, redes sociais, universidades e wikis. O volume é muito maior que o corpus atual, mas não significa que todo o conteúdo possa ser usado.

Os termos oficiais avisam que a coletânea mistura licenças diferentes e exigem observar a licença específica de cada documento. O cabeçalho do corpus e o site do projeto têm condições próprias; elas não devem ser confundidas com a licença do texto-fonte. O importador BACH já verifica a licença dentro de `biblFull`, preserva versão/commit, checksum por shard, ID de origem, autoria e SHA-256, e mantém cada documento em quarentena com permissões falsas.

A próxima expansão deve priorizar documentos com CC0-1.0 e CC BY 4.0 explicitamente indicadas no `biblFull`; CC BY-SA só após uma revisão documentada das obrigações ShareAlike e sua compatibilidade com o uso/distribuição pretendido. Documentos com NC, ND, licença ausente, ambígua, não reconhecida, possível dado pessoal ou conteúdo sintético continuam excluídos. Rótulos de domínio público sem evidência individual permanecem candidatos e não entram no pré-treino.

O workflow existente `Importar Corpus Carolina PT-BR por licença de documento` consegue processar taxonomias separadamente, preservando cada resultado para revisão humana. Primeiro precisamos medir quantos documentos e tokens BPE aprováveis existem em cada taxonomia, quanto disso é português brasileiro e quais autores/origens se repetem. Só depois da revisão humana/legal e da aprovação item a item os arquivos podem sair da quarentena. Essa é a via provável para multiplicar o volume de pré-treino sem afrouxar o gate.

## Expansão conversacional humana — OASST1/OASST2

A importação real mais recente preservou, em quarentena, **411 caminhos de conversa e 1.038 mensagens elegíveis**, além de **779 pares de preferência humana brutos**. Esses pares não são automaticamente exemplos SFT prontos. A auditoria offline identificou 538 perguntas únicas e 141 pares pergunta/resposta potencialmente novos após deduplicação exata contra a base; esses 141 continuam candidatos, não foram promovidos nem escritos em um arquivo SFT.

O importador mantém a proveniência das escolhas humanas:
- respostas escolhidas (chosen) são candidatas somente quando têm preference_signal=human_rank e rank 0;
- respostas rejeitadas (rejected) nunca entram como alvos SFT;
- perguntas e respostas são deduplicadas contra a base e contra outros pares;
- IDs de participantes são usados apenas em memória para construir famílias de autoria e não são exportados;
- hashes de conversas, preferências e manifesto são registrados;
- OASST permanece reservado à trilha conversacional/SFT, não ao pré-treinamento.

### Novo bloqueio de direitos e conteúdo

A licença Apache-2.0 e a autorização registrada do proprietário foram preservadas como evidência, mas não são tratadas como substitutas de revisão humana independente. A importação gera um candidato com permissões efetivas training_permission=false, commercial_use_allowed=false e legal_reviewed=false.

Para cada pacote upstream fixado (OASST1 e OASST2) são necessárias três revisões humanas distintas, independentes do proprietário e ligadas ao SHA-256 do arquivo compactado exato:
1. conteúdo, integridade da edição/transcrição, moderação, PII e material de terceiros;
2. direitos e escopo de uso no Brasil, inclusive treinamento e adaptação;
3. uso comercial do modelo e distribuição de checkpoint.

No manifesto atual, as seis revisões estão vazias/pendentes. O workflow mais recente termina em blocked_pending_independent_reviews, guarda somente o relatório de bloqueio e confirma training_started=false, sft_started=false, sft_artifacts_created=false, holdout_artifacts_created=false e checkpoints_modified=false. Não cria diretórios sft/ ou holdout/. O artefato de preparação não contém exemplos de treinamento.

### Bloqueio independente de autoria

A análise de autoria sobre os alvos assistant selecionados encontrou 277 árvores elegíveis, 63 autores de respostas e 665 alvos assistant selecionados em toda a base de análise. Esses registros formam apenas cinco componentes conectados por autoria; o maior contém 273 árvores e um colaborador aparece em 184 das 277. O splitter exige nove componentes independentes (três por partição). Portanto, mesmo após as revisões de direitos, a divisão de treino/validação/teste continuará bloqueada até que existam mais autores independentes reais. Não dividir árvores de um mesmo autor nem aplicar teto de contribuição automaticamente para fabricar holdouts.

Os diagnósticos anteriores de sensibilidade por teto de árvores são apenas estudos de impacto. Eles reduzem a quantidade de respostas elegíveis e não constituem uma política de exclusão aprovada. A solução de escala é coletar novos diálogos originais com autores distintos, proveniência verificável, consentimento e revisão independente.

### Estado operacional da trilha OASST

- Dados brutos elegíveis importados: 411 caminhos e 1.038 mensagens.
- Preferências humanas brutas: 779 pares; perguntas únicas: 538.
- Pares potencialmente novos após deduplicação: 141, ainda em quarentena.
- Revisões independentes de direitos/conteúdo/comercial: 0 de 6 concluídas.
- Componentes de autoria no diagnóstico: 5; mínimo exigido pelo splitter: 9.
- SFT, holdouts e mudança de checkpoint: não executados.

**Conclusão:** OASST é uma fonte candidata, não uma fonte liberada. O novo bloqueio de direitos precisa ser removido por revisões humanas reais, e o bloqueio de autoria precisa ser resolvido por coleta adicional de respostas humanas independentes. Nenhum SFT deve ser iniciado antes dos dois gates passarem.

## Ordem de liberação

1. Passar os testes de autoria, hash, deduplicação e separação sem vazamento.
2. Obter mais texto autorizado e diversificado para o pré-treino; recalcular o orçamento BPE por split. Não iniciar o otimizador enquanto o controle de escala do projeto não passar.
3. Gerar um novo checkpoint-base em diretório de candidato, sem substituir a base anterior; medir perda em treino/validação/teste, bits por byte, diversidade do corpus e geração qualitativa.
4. Preparar SFT com OASST e respostas escolhidas por avaliação humana. Treinar um único candidato de controle, preservar todos os pesos anteriores e manter publicação desligada.
5. Inspecionar as prévias geradas e medir perda no holdout externo OASST, sem revelar as respostas de referência ao processo de geração.
6. Rodar o benchmark independente de 31 casos com baseline e candidato usando a mesma versão corrigida do tokenizer; comparar 0/31 histórico com a execução nova.
7. Não promover candidato sem avaliação humana independente do checkpoint exato e aprovação dos gates.

**Estado desta auditoria:** código e preparação em revisão numa branch; nenhum novo pré-treino, SFT, alteração de pesos ou publicação foi iniciado por este trabalho.
