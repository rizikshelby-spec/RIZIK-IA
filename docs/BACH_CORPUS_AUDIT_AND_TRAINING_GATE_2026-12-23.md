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

## Expansão conversacional humana

O candidato OASST1/OASST2 PT-BR já preparado contém 411 caminhos de conversa e 1.038 mensagens elegíveis. O artefato também contém 779 pares de preferência humana; os pares representam 538 perguntas únicas. Após normalização e deduplicação contra os diálogos existentes, a auditoria offline encontrou **141 pares pergunta/resposta potencialmente novos**.

A preparação nova:
- exige a presença de `user_id` no processamento em memória para construir componentes de autoria entre árvores e entre OASST1/OASST2;
- exporta somente um identificador opaco de cluster de autoria, nunca o `user_id`;
- inclui em SFT somente a resposta `chosen` com `preference_signal=human_rank`, `chosen_value=0` e rank rejeitado maior;
- nunca copia a resposta `rejected` para o SFT;
- deduplica pergunta+resposta contra a base e contra outros pares;
- verifica SHA-256 de conversas, preferências e manifesto;
- realiza a separação de origem, autoria, tarefa e estrutura depois de unir os exemplos elegíveis, para que os holdouts continuem independentes;
- reserva OASST exclusivamente ao SFT, não ao pré-treinamento.

### Bloqueio encontrado no preflight de autoria

A importação mais recente exige identificador de participante válido apenas em memória, não exporta esses IDs e calcula clusters usando somente autores de respostas assistant que serão alvos de loss. A medição corrigida considera somente alvos assistant que foram selecionados globalmente para supervisão. Ela encontrou 277 árvores com alvos selecionados, 63 autores de respostas e cinco componentes independentes de autoria; o maior componente reúne 273 árvores (um único colaborador aparece em 184 das 277). Os 552 exemplos candidatos são compostos por 411 caminhos de diálogo e 141 pares pergunta/resposta novos escolhidos por rank humano. Ainda assim, os cinco componentes não permitem a separação exigida: o splitter requer pelo menos nove componentes (três em cada partição). O workflow termina com `blocked_insufficient_author_clusters`, sem criar `sft/` ou `holdout/`. No artefato real, base_conversations=411, preference_examples_added_to_candidate=141, input_conversations=552 e independent_family_counts.authorship=5; o gate exige ao menos nove componentes (três por partição). O preflight também exige pelo menos dez conversas e três famílias de autoria distintas em cada holdout externo, e valida o mínimo de dez conversas no treino antes de criar artefatos. O preparador rejeita rótulos temporários `openassistant:unselected-tree:*`: eles servem apenas para reconstrução, não comprovam autoria independente nem podem ser contados como família de treino. A simulação agregada de teto por colaborador apresenta estes resultados diagnósticos: teto 2 = 37 árvores, 20 componentes e 57 alvos assistant; teto 3 = 48 árvores, 17 componentes e 75 alvos; teto 5 = 66 árvores, 16 componentes e 99 alvos; teto 10 = 88 árvores, 15 componentes e 148 alvos; teto 20 = 113 árvores, 13 componentes e 215 alvos. O conjunto integral tem 665 alvos assistant selecionados. Assim, os limites menores recuperam diversidade, mas retêm apenas 8,6% a 14,9% dos alvos; o teto 20 retém 32,3% e ainda deixa um componente com 79 árvores. Os números exatos do artefato mais recente relatorio_importacao.json devem prevalecer sobre simulações anteriores: sem excluir autores, há 277 árvores elegíveis, 63 autores de respostas, 665 alvos assistant selecionados e cinco componentes conectados; o maior componente contém 273 árvores. A sensibilidade agregada por teto de árvores por autor registrou: teto 2 = 34 árvores, 42 alvos assistant e 20 componentes; teto 3 = 43 árvores, 53 alvos e 19 componentes; teto 5 = 58 árvores, 72 alvos e 18 componentes; teto 10 = 72 árvores, 100 alvos e 13 componentes; teto 20 = 84 árvores, 122 alvos e 12 componentes. Esses limites retêm somente 6,3% a 18,3% dos 665 alvos. Não são aplicados automaticamente, não exportam IDs pessoais e não aprovam SFT; demonstram que limitar autores sem coletar mais respostas humanas reduz a escala drasticamente.

A contagem de 141 pares é a deduplicação exata de pergunta + resposta escolhida contra a base de 411 diálogos e entre os próprios pares, usando normalização Unicode NFKC, casefold e espaços. Somente respostas humanas com rank 0 são candidatas; respostas rejeitadas continuam fora do SFT.

A nova preparação precisa passar CI e ser executada sobre um novo artefato de importação produzido pelo código atualizado. O artefato antigo sem os novos hashes/famílias não é compatível e não será reutilizado.

## Ordem de liberação

1. Passar os testes de autoria, hash, deduplicação e separação sem vazamento.
2. Obter mais texto autorizado e diversificado para o pré-treino; recalcular o orçamento BPE por split. Não iniciar o otimizador enquanto o controle de escala do projeto não passar.
3. Gerar um novo checkpoint-base em diretório de candidato, sem substituir a base anterior; medir perda em treino/validação/teste, bits por byte, diversidade do corpus e geração qualitativa.
4. Preparar SFT com OASST e respostas escolhidas por avaliação humana. Treinar um único candidato de controle, preservar todos os pesos anteriores e manter publicação desligada.
5. Inspecionar as prévias geradas e medir perda no holdout externo OASST, sem revelar as respostas de referência ao processo de geração.
6. Rodar o benchmark independente de 31 casos com baseline e candidato usando a mesma versão corrigida do tokenizer; comparar 0/31 histórico com a execução nova.
7. Não promover candidato sem avaliação humana independente do checkpoint exato e aprovação dos gates.

**Estado desta auditoria:** código e preparação em revisão numa branch; nenhum novo pré-treino, SFT, alteração de pesos ou publicação foi iniciado por este trabalho.
