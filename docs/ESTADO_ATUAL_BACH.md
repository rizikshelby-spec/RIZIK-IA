# Estado atual verificado da BACH AI

## Correção da origem do candidato neural — 25/12/2026

A avaliação do run `51692833596` (commit `8010ff14d9094b33a6ad4620e6100222f6e7bc44`) executou o caminho de fallback histórico porque nenhum `TRAINING_RUN_ID` próprio foi selecionado. O workflow baixou o artefato OASST legado `bachgpt-v2-oasst-candidate` (run `50815117936`). O relatório resultante registrou `candidate_training_run_id=""`, ausência de `integrity.json`, zero passos do otimizador e 0/23 tarefas neurais aprovadas. **Esse resultado é uma avaliação do checkpoint legado OASST, não prova de aprendizagem de um candidato SFT próprio da BACH.** O artefato histórico e seu relatório permanecem preservados; nenhum peso foi alterado nesta correção.

A seleção automática do OASST foi removida de `.github/workflows/validar-bach.yml`. A validação só baixa candidato quando recebe um `training_run_id` concluído, originado do workflow `Treinar conversação própria da BACH`, com pacote que contém o mesmo ID e `integrity.json` validado. Sem esse candidato, o runtime determinístico continua sendo testado, mas nenhuma rede/checkpoint é carregado; o relatório marca `blocked_no_authorized_candidate`, com tarefas neurais não executadas. OASST permanece em quarentena.


**Atualização de estado: 24/12/2026.** Este documento contém registros históricos de 21/12; qualquer afirmação histórica de autorização, aprovação ou execução abaixo foi supersedida pelos diagnósticos e manifestos atuais descritos nesta atualização. O histórico técnico detalhado está em `docs/BACH_SFT_ROOT_CAUSE_AND_REPAIRED_PIPELINE_2026-12-21.md`.

## Atualização de tokenizer e corpus lexical — main 857e2c2 (24/12/2026)

- PR #292 foi integrada em `main` (merge commit `4027a7767a329e28455e51f553a7be0c784bf0a5`), preservando a auditoria Pirá já incorporada pela PR #289. O commit seguinte `857e2c2cb22b1c13b58c899c52ff708a309dd288` corrige a indentação YAML da etapa de regressão Unicode.
- O Byte-BPE agora rejeita IDs negativos, fracionários, booleanos e fora do vocabulário; interrompe a decodificação no primeiro EOS; e rejeita UTF-8 inválido/incompleto em vez de substituir bytes silenciosamente. Python, JavaScript e runtime de geração usam regras estritas e testadas.
- A bateria de paridade cobre português NFC/NFD, marcas combinantes, moedas, números, operadores matemáticos, setas, tipografia, emojis compostos, scripts não latinos, HTML/JSON/código, controles e fronteiras de EOS. A auditoria do holdout conta categorias Unicode sem exportar o texto.
- Nenhum merge BPE, tamanho de vocabulário, peso, checkpoint ou corpus ativo foi alterado por essa alteração. O experimento BPE-2048/contexto 220 continua separado; a melhora de round-trip/decodificação não representa aprendizagem semântica.
- Tatoeba foi acrescentada ao catálogo somente como candidata lexical: subcoleção `sentences_CC0`, dependente de snapshot/hash, correspondência de autor, originalidade (`base=0`), revisão da variante PT-BR, PII, diversidade e qualidade. Permissões de treino, uso comercial, revisão legal e checkpoint permanecem false. Nenhum export foi baixado ou importado.
- Pirá continua catalogada em quarentena por divergência de escopo CC BY 4.0/CC0 1.0 e ausência de identificadores individuais de colaboradores. OASST continua em quarentena.

### Validação após a integração

- `Validar BACH AI` na main `857e2c2`: run **51690151223**, conclusão success; 23/23 etapas do workflow.
- `Validar BACH Generative Core` no merge commit `4027a77`: run **51690061824**, conclusão success; 33/33 etapas.
- Teste descartável de fine-tuning em RAM: run **51690061853**, conclusão success; 8/8 etapas. Nenhum checkpoint persistente ou peso de produção alterado.
- Build e deploy do GitHub Pages na main `857e2c2`: run **51690149849**, conclusão success.
- O smoke test do site publicado (run **51690061874**, iniciado no merge commit `4027a77`) ainda estava aguardando a publicação correspondente no momento deste registro; não é contado como aprovado.
- O relatório independente recém-gerado na validação da main está no artefato **17810406842**: runtime determinístico 23/23, Transformer candidato 0/23 tarefas de conteúdo, base 0/23 e EOS do candidato 2/23. `quality_gate_passed=false`, `training_started=false`, `weights_modified=false`. A generalização neural permanece bloqueada.
- A PR #293 foi fechada sem merge por ter ficado obsoleta depois da integração da PR #292. A PR #290 e a PR #294 também foram encerradas sem merge; a implementação ativa está em main via PR #292.

**Consequência:** CI verde comprova que código, validadores e proteção de dados executaram corretamente. Não aprova o Transformer, não libera treinamento e não autoriza a execução dos 31 casos congelados.


## Verificação mais recente de generalização — 24/12/2026

- A execução [Validar BACH AI #51690151223](https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/51690151223) terminou com sucesso na main, commit 857e2c2cb22b1c13b58c899c52ff708a309dd288. O artefato [bach-independent-generalization-report #17810406842](https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/51690151223/artifacts/17810406842) está vinculado exatamente a esse commit.
- **Runtime determinístico:** 23/23 tarefas passaram. Isso valida parser, português, solucionadores, roteamento e regras do runtime; não mede aprendizagem do Transformer.
- **Transformer, inferência direta:** candidato SFT 0/23 tarefas de conteúdo; base 0/23. EOS do candidato 2/23 (8,70%); base 0/23. Em 21/23 tarefas o candidato atingiu o limite de 96 tokens; as duas respostas restantes encerraram aos 8 e 71 tokens. As saídas continuam incoerentes.
- **Integridade e aprendizagem:** integrity_verified=false porque integrity.json está ausente; learning_signal_verified=false; validation_improved=false; optimizer_steps=0. A diferença histórica de 53/53 tensores e 2.608.511 valores não comprova atualização de treino válida. O relatório registra training_started=false, weights_modified=false e publication_approved=false.
- Hashes do candidato histórico — checkpoint 47b5e071a3631ddac03c6fa544477d8ddb851ef5d35910146612db15e85d4dd9; tokenizer 762b857ae484d4ba08ab3434b53c293b8a217e4dbfe77730c3ad73317fb99117; ONNX 799f5f6d297d3e51cca7d9c32545af74b061f3421b81d08c68965c3514740ed7; manifesto 6183d4eca69457a39d5cd88fffc206ff473e4c0227e5dcf9613f127f3a4022f7. Esses são hashes históricos preservados, não novos pesos.
- A causa dominante continua sustentada pelo preflight anterior: 1.676.586 tokens para 2.215.296 parâmetros (0,756823 tokens/parâmetro), concentração de 88,2578% no autor dominante, dois autores no treino, ausência de autores literários inéditos em validação/teste e 69 revisões independentes ainda ausentes. O piso atualizado de escala/diversidade permanece obrigatório; não iniciar novo treino com fontes em quarentena.
- Correções incorporadas que não devem ser repetidas: PR #282 corrigiu vazamento de turnos e duplicatas entre splits; PR #287 fixou os pisos de escala/diversidade e o estado de candidato; PR #286 adicionou regressões contínuas para o treinador e inferência; PR #288 validou geração após aprendizado descartável em memória; PR #202 corrigiu o tratamento de fontes comerciais/não comerciais. A auditoria Pirá foi integrada pela PR #289.
- **Byte-BPE/UTF-8 na main:** Python e JavaScript rejeitam IDs inválidos, encerram no primeiro EOS e decodificam UTF-8 estritamente; o runtime usa TextDecoder fatal. Os testes ampliaram cobertura de Unicode, acentos compostos, símbolos, emojis, código e paridade entre linguagens. São correções de integridade/representação e não evidência de melhor aprendizagem semântica. Nenhum vocabulário ativo, peso ou checkpoint foi alterado.
- **Fontes candidatas:** Pirá permanece em quarentena devido à divergência entre CC BY 4.0 no cartão/README e CC0 1.0 no LICENSE, uso de textos de apoio Scopus/ONU e ausência de IDs estáveis de colaboradores. Tatoeba foi adicionado somente como candidato ao export textual sentences_CC0; precisa de autor por sentença, frase original (base=0), revisão humana de variante PT-BR, privacidade e SHA-256. Pirá e Tatoeba mantêm training_permission=false, commercial_use_allowed=false, checkpoint_distribution_permission=false; nenhum arquivo foi importado ou treinado.
- OASST e os textos Gutenberg continuam em quarentena. Nenhum pré-treino, SFT, ajuste de EOS ou publicação foi iniciado; nenhum checkpoint foi modificado nesta atualização.

## Estado dos 31 casos congelados — 24/12/2026

- Inventário íntegro e inalterado: avaliacao/casos.jsonl contém exatamente 31 casos; Git blob SHA-1 e74424f03eca511a10bb861268cf1e276631a006. avaliacao/criterios.json contém exatamente 31 critérios; Git blob SHA-1 9bb6e48a04e53e850d5fc8c46a7a19bd1d56a60.
- A avaliação oficial nova continua **não executada**. O workflow .github/workflows/avaliar-bach-ia1-31-e2e.yml é workflow_dispatch e exige relatório neural aprovado, com ID e SHA-256, produzido no mesmo commit exato da main.
- Condições de liberação: pelo menos 20/23 tarefas neurais aprovadas, EOS >= 50%, hashes de checkpoint/tokenizer/ONNX/manifesto válidos, integrity_verified=true, learning_signal_verified=true, validation_improved=true, weights_changed=true, passos reais do otimizador e exclusão explícita dos 31 casos de todo treino.
- **Bloqueio atual:** relatório #51690151223 — Transformer 0/23, EOS 2/23 (8,70%), integrity.json ausente e nenhum sinal de aprendizagem verificado. Portanto, não executar o workflow dos 31. Runtime 23/23 não substitui a avaliação neural.
- Os 31 casos continuam permanentemente fora de treino, SFT, RAG, embeddings, dados sintéticos, ajuste de respostas e validação de checkpoints. O histórico baseline 0/31 não é resultado da versão atual e não deve ser repetido antecipadamente.
- Próximo passo permitido: conseguir dados autorizados e diversos, concluir revisões independentes por hash, atingir escala e executar preflight estrito. Só depois produzir aprendizagem neural comprovada e executar uma única avaliação oficial dos 31 casos. Não afrouxar gates nem alterar casos/gabaritos.

## Núcleo próprio

- A BACH usa um Transformer decoder-only próprio, Byte-Level BPE v2, treinado do zero em PyTorch e exportado para ONNX Runtime Web/WASM.
- A base preservada tem 2.215.296 parâmetros, vocabulário 2.048 e contexto 220. **Correção do registro histórico:** as permissões anteriormente descritas como autorizadas não são consideradas válidas no estado atual. O preflight mais recente registra 23 documentos (12 Gutenberg e 11 atos oficiais), 1.676.586 tokens BPE de treino (0,756823 token/parâmetro), zero fontes com as três revisões independentes completas e bloqueio de treinamento. A Lei 11.340/2006 permanece excluída. Consulte `docs/DIAGNOSTICO_NEURAL_E_DIVERSIDADE_CORPUS_2026-12-24.md` e `docs/STATUS_CORPUS_ESCALA_E_HOLDOUTS_2026-12-23.md` para os números e bloqueadores.
- A exportação ONNX e a equivalência numérica PyTorch/ONNX Runtime, incluindo KV-cache incremental, passaram.
- A medição BPE exata e somente leitura (run 50889912567, artifact 17475713541) reconstruiu os mesmos 12 textos, confirmou os hashes do manifesto e tokenizer e reproduziu os bytes do fluxo de treinamento: 3.462.230 treino, 296.156 validação e 284.597 teste. Contagem exata com o Byte-BPE v2 do checkpoint (um EOS por obra): 1.080.113 tokens no treino, 92.814 na validação e 95.323 no teste. São 0,48757051 tokens de treino por parâmetro para 2.215.296 parâmetros. A referência diagnóstica de 20 tokens/parâmetro equivale a 44.305.920 tokens de treino; o corpus representa 2,437853% dessa referência. Os 3.000 passos × batch 8 × contexto 220 correspondem a 5.280.000 posições nominais, ou 4,8884 exposições sobre o corpus de treino único. A primeira contagem, run 50889380760, incluía whitespace removido pelo treinador e foi descartada; a medição final reproduz `read_text().strip()` por obra e a junção com duas quebras de linha. Esses números explicam por que repetir passos não substitui ampliar dados autorizados. A referência de 20 é orientativa e não um gate universal. A geração do modelo-base continua incoerente; prioridade: expandir dados de português autorizados, diversos e de origem verificada.
- O núcleo base pode ser carregado apenas no modo experimental. A geração experimental não deve ser confundida com o cérebro conversacional aprovado.

## SFT conversacional

- **Estado atual (24/12): OASST PT-BR está em quarentena; não está aprovado para SFT.** A importação mais recente encontrou 411 caminhos e 1.038 mensagens elegíveis, mas o manifesto registra `training_permission=false`, `commercial_use_allowed=false`, `legal_reviewed=false` e `independent_reviews_complete=false`. Faltam revisões independentes de conteúdo, direitos e escopo comercial para OASST1 e OASST2, vinculadas aos hashes exatos. Os 779 pares de preferência ficam separados e não são conversas SFT. `training_started=false`, `sft_started=false`, `sft_artifacts_created=false`, `holdout_artifacts_created=false` e `checkpoints_modified=false`.
- **Os experimentos das execuções 50879206559/50885333622 são históricos e não representam aprovação de dados nem do modelo.** Os checkpoints/ONNX daquele pacote permanecem candidatos históricos reprovados; a CI de empacotamento apenas validou o empacotamento, não a qualidade neural. A preparação atual em quarentena está documentada em `corpus_conversas/README.md` e `docs/REVISAO_INDEPENDENTE_OASST_2026-12-24.md`.
- **Resultado neural independente mais recente (24/12): 0/23 tarefas de conteúdo aprovadas para o candidato SFT e 0/23 para a base; EOS do candidato 2/23 (8,70%).** A integridade também ficou bloqueada pela ausência de `integrity.json` no candidato histórico. O diagnóstico de 20 tarefas igualmente não aprovou generalização. Esses resultados substituem qualquer leitura otimista dos benchmarks históricos abaixo.
- Resultados históricos dos benchmarks pareados de 21/12:
  - EOS 1.0: loss val/test 4,75417/4,72805; 3/31 encerraram com EOS; 7/83 verificações; 0/31 casos aprovados.
  - EOS 4.0: loss val/test 4,75597/4,73131; 14/31 encerraram com EOS; 6/83 verificações; 0/31 casos aprovados.
- Inspeção direta das prévias de validação confirma geração incoerente e repetitiva nos dois candidatos. EOS 4.0 aumenta a frequência de parada, mas não corrige respostas; em algumas prévias há resposta vazia. Nenhum dos candidatos é aprovado.
- Nenhum deles foi publicado nem ativado. O SFT v2 está tecnicamente reproduzível, mas o cérebro conversacional continua reprovado.

## Publicação e segurança

- `artifacts/bach-chat/status.json` permanece `published=false`.
- `avaliacao/aprovacao.json` permanece `approved=false`; ainda não existe hash ONNX aprovado.
- Não promover modelo por conclusão do workflow, redução da loss ou equivalência ONNX. Exigir gate conversacional aprovado, teste independente, inspeção humana de respostas/previews e revisão técnica do hash ONNX exato.

## Expansão de dados

- Separar rigorosamente três trilhas: pré-treino de textos longos e diversos; SFT com diálogos humanos autorizados; RAG para fatos atuais/citáveis.
- SciELO pode fornecer artigos CC-BY/CC0, mas é obrigatório conferir a licença de cada artigo no XML/PDF; periódicos anteriores a 2015 podem manter licenças diferentes.
- Auditoria SciELO em amostra (12 artigos, offset 100.000, dataset revision `a25f42f5ebe9dd04ef2fed97564079d19597ff65`, run 50895279281, artefato 17478758406): 9/12 bloqueados porque o Crossref não depositou uma licença compatível com a licença XML; 2/12 bloqueados por divergência de título/DOI entre ArticleMeta e Crossref; 1/12 bloqueado por Crossref 404. Resultado: 0 candidatos liberados. A página HTML SciELO respondeu HTTP 403 no runner; foi mantido fallback somente quando ArticleMeta e Crossref retornam DOI/título/licenças consistentes. O pacote foi analisado só em memória e o relatório guarda metadados/hash, nunca texto integral. Todas as permissões continuam false. Isso confirma que não se pode usar o rótulo CC-BY do conjunto como licença global; a SciELO segue em quarentena até a licença por artigo e eventuais diferenças de versão serem verificadas.
- BNDigital pode fornecer obras em domínio público ou com autorização, por item; conferir edição, tradução, titular e materiais de terceiros, e preservar a atribuição da Fundação Biblioteca Nacional.
- Common Voice é CC0 para datasets de idioma, mas suas sentenças curtas servem como suplemento linguístico e não como diálogos. Respeitar o Mozilla Data Collective e excluir áudio/IDs de falantes.
- Carolina 2.0.1: o primeiro shard da taxonomia pub produziu 15 documentos Public-Domain-Candidate a partir de 26 registros, mas 0 estão aprovados; 7 foram rejeitados por possível PII e 4 por tamanho. Manifesto permanece training_permission=false e commercial_use_allowed=false; amostras exibem problemas de OCR. Revisão de direitos e qualidade item a item é obrigatória.
- Project Gutenberg adicional: lote expandido para oito obras em quarentena (O Cortiço, O Atheneu, A fallencia, Innocencia, A escrava Isaura, A Pata da Gazella, Cantos e Obras poeticas de Gregorio de Mattos Guerra - Tomo I), total de 2.985.699 caracteres. Artefato 17474294655; SHA-256 dos oito textos foi recalculado e conferido. Todos seguem com treino/comercial/distribuição/legal_reviewed=false; importação não alterou corpus ativo ou checkpoints. Pendências incluem epígrafes e contribuições de terceiros, direitos editoriais, retrato/ilustrações, ortografia histórica e incerteza biográfica/contribuição de Manuel Pereira Rebello. Não promover sem revisão item a item.
- Gutenberg PT-BR — lote expandido de 16 obras solicitado em 21/12: 12 textos foram importados como candidatos de revisão (4.164.444 caracteres) e 4 foram rejeitados explicitamente. Run 50896306632, artefato 17478529698. Rejeições: eBook 69239 (`Era uma vez...`) abaixo do mínimo de tamanho/densidade; eBooks 24190, 28691 e 29161 mantiveram wrapper do Project Gutenberg no corpo. Os filtros não foram relaxados; os rejeitados não entraram nos arquivos de texto. Os 12 aceitos permanecem `training_permission=false`, `commercial_use_allowed=false`, `checkpoint_distribution_permission=false`, `legal_reviewed=false`; corpus ativo e checkpoints não foram modificados. Isso é quarentena para revisão de direitos/conteúdo, não liberação para pré-treino.
- Dataseek PT-BR (livros do acervo Domínio Público + DOU): 48.369 linhas lidas, 39.556 registros aceitos após filtros óbvios, agrupados em 13.526 documentos e 398.769.899 bytes. Artefato de revisão 17454435222 contém metadados para 200 itens de amostra (100 por fonte), sem trechos de texto; corpus e manifestos continuam em quarentena, sem permissão de treinamento. A triagem automática de CPF/CNPJ/telefone não comprova ausência de PII; não usar para treinamento sem revisão de direitos por documento e amostras completas de conteúdo.
- Métricas de escala adicionadas ao pré-treinador: train_tokens, validation_tokens, test_tokens, tokens/parâmetro, referência diagnóstica de 20 tokens/parâmetro e exposição nominal por passos/batch/contexto. A referência é indicativa, não gate universal. Os testes de arquitetura/motor e fine-tuning passaram; a base já treinada em 50875349309 não contém retroativamente esses novos campos. O próximo pré-treino que usar o motor atualizado registrará os números exatos. O medidor independente confirmou equivalência do contador BPE vetorizado com ByteBPETokenizer.encode, inclusive pares sobrepostos; conferiu hashes e bytes exatos do fluxo do treinador; nenhum peso foi alterado e nenhum treinamento foi iniciado.
- Não importar o Corpus Carolina inteiro: os documentos têm licenças variadas e o cabeçalho do corpus tem CC BY-NC-SA. Filtrar somente por licença individual e revisar obrigações antes de qualquer uso.
- Manter validação e teste por obra, árvore, autoria e origem, fora de qualquer treino.

## Biblioteca e ferramentas

- A interface principal usa `BACHCognition.respond`, com roteadores locais, memória, RAG e ferramentas. Nenhum serviço externo de inferência deve substituir o modelo próprio.
- Pesquisa web e recuperação de referência são capacidades separadas do pré-treino; fatos atuais precisam vir de fontes atualizadas e citáveis.
- Imagem, áudio e vídeo permanecem capacidades separadas e não são prova de qualidade conversacional do Transformer.


## Atualização de auditorias e validações — 21/12/2026 (execuções mais recentes)

### SFT pareado e pacote de artefatos

- A execução 50885333622 terminou com sucesso em todas as etapas e publicou o artefato bachgpt-v2-eos-matched-sft-experiment (ID 17474672248, SHA-256 f2fb97425cd5a48c4684da71e892631ffc833833e40a95e83126d605acc5701a). A falha de empacotamento da execução anterior foi corrigida: o aviso de atribuição OASST é gerado a partir do manifesto e a cópia oficial da licença Apache 2.0 é anexada.
- A formatação de quebras de linha do aviso OASST foi corrigida no workflow em e9fc35efeb2c640a1446637f13dd4f2c4ab624e6. O pacote local corrigido contém os mesmos checkpoints/ONNX/relatórios e avisos com linhas separadas. Isso é correção de empacotamento, não mudança de pesos ou de qualidade.

### Novas auditorias de fontes

- Carolina pub: run 50886198269, 26 registros examinados, 15 extraídos como Public-Domain-Candidate, nenhum aprovado. A taxonomia não substitui prova documental de domínio público por obra, edição, tradução e conteúdo de terceiros. Ver docs/CAROLINA_PUB_REVIEW_2026-12-21.md.
- Carolina wik: run 50887744145, 1.088 registros do primeiro shard examinados, zero aceitos; todos falharam por missing_source_license. O diagnóstico não encontrou licença individual nos metadados biblFull. O artefato público contém apenas metadados, sem textos. Ver docs/CAROLINA_WIK_REVIEW_2026-12-21.md.
- Gutenberg brasileiro adicional: run 50887846842, quatro obras em quarentena, 1.616.679 caracteres limpos, hashes de origem e texto preservados. A estimativa de prazo patrimonial é apenas triagem. Todas as permissões de treino, uso comercial, distribuição de checkpoint e revisão jurídica continuam falsas. Artefato 17476275142.

### Testes do site e infraestrutura

- Validação da aplicação no commit e9fc35efeb2c640a1446637f13dd4f2c4ab624e6: run 50888340652, sucesso.
- Validação do núcleo generativo no mesmo commit: run 50888340630, sucesso.
- Deploy do GitHub Pages no mesmo commit: run 50888339934, sucesso.
- Teste real do site: run 50888333824, sucesso. Cinco cenários completos de conversa (mangá, série, livro, música e jogo) passaram; não foram registrados erros de página nem falhas de requisições locais. Esses testes validam roteamento, recuperação, ferramentas e interface, não certificam o Transformer como modelo conversacional.
- A interface continua indicando corretamente “BACHGPT próprio (aguardando modelo • normal)”. Nenhum SFT candidato foi promovido.

### Próximo critério técnico

- Usar o novo manifesto de treinamento para registrar contagens exatas de tokens BPE e exposição por parâmetro no próximo pré-treino. A referência de 20 tokens/parâmetro é somente diagnóstica; não deve virar gate automático.
- Não iniciar novo treino com Carolina, Dataseek ou outras fontes em quarentena. Priorizar conteúdo longo cujo direito de uso comercial, adaptação, atribuição, autoria e proveniência estejam aprovados por item; ampliar separadamente o conjunto de diálogos humanos autorizados para SFT.

## Correções adicionais verificadas — 21/12/2026

- Geração PyTorch agora replica a penalidade de repetição do runtime JavaScript/ONNX: apenas tokens gerados, janela recente de 64 e ajuste de logits consistente. O auditor valida vocabulário/EOS e calcula corretamente a saída após truncamento de contexto.
- O CI generativo passou na execução 50892439855 (25 etapas). Foram adicionados testes de regressão para a geração e o auditor.
- O treinador agora permite configurar um piso explícito de tokens BPE por parâmetro e bloqueia antes de criar o otimizador quando o corpus é menor. O workflow Gutenberg exige 20 tokens/parâmetro como piso operacional, uma heurística diagnóstica escolhida para este pipeline, não garantia de qualidade.
- O importador Gutenberg foi generalizado para lotes com qualquer quantidade de obras, desde que haja ao menos 3 treino, 1 validação e 1 teste, holdouts declarados e registro de direitos correspondente para cada item. O workflow agora valida os splits dinamicamente.
- Essa mudança não libera as obras adicionais: os oito livros em quarentena, Carolina e Dataseek continuam com permissões falsas e não são usados no treino.
- Não houve novo treinamento, exportação de pesos, alteração de checkpoint, publicação ou aprovação. artifacts/bach-chat/status.json segue published=false; avaliacao/aprovacao.json segue approved=false.

### Confirmação final de CI e preparação expansível

- Após as correções de escala mínima, importação dinâmica e origem com commit pinado, o workflow Validar BACH Generative Core concluiu com sucesso na execução 50893380849. Todos os 25 passos passaram, incluindo os testes de geração, auditor do contexto, escala mínima e novos itens Gutenberg com registro de direitos correspondente.
- A validação geral Validar BACH AI concluiu com sucesso na execução 50893380986.
- O importador agora aceita um número variável de obras, usa a lista de splits/holdouts do manifesto e aceita source_commit somente quando é SHA completo de 40 caracteres no repositório HARUNEXA autorizado. O guia docs/EXPANSAO_CORPUS_GUTENBERG_BACH.md descreve o procedimento para novos itens.
- Essas validações não são benchmark de inteligência: ainda não há pesos conversacionais aprovados, nenhum novo pré-treino foi executado e nenhuma fonte em quarentena foi liberada.

## Expansão dos candidatos de dados e preferência humana — 21/12/2026

### Gutenberg brasileiro para revisão

- Importação de revisão executada com 19 obras candidatas. Foram preparados 14 textos completos, 4.632.874 caracteres limpos; 5 registros foram rejeitados antes do pacote de texto (um abaixo do limite mínimo de conteúdo e quatro com wrapper/mistura de metadados Gutenberg que não passou na limpeza). O relatório registra as rejeições individualmente. Nenhum limite de qualidade foi afrouxado para forçar entrada.
- Artefato `bach-gutenberg-ptbr-review-candidates`, ID 17478944558, SHA-256 `b986867187fed3c468301c44d72b96836bfedb477059c2ead2757b7b9f66db07`. Todos os 14 manifestos preparados permanecem `training_permission=false`, `commercial_use_allowed=false`, `checkpoint_distribution_permission=false`, `legal_reviewed=false`, sem split de treino. O workflow declara `training_started=false`, `active_corpus_modified=false` e `checkpoint_modified=false`.
- As 19 entradas são candidatas de pesquisa, não 19 obras aprovadas. A revisão de autoria, edição, terceiros, notas, prefácios, imagens e proveniência segue pendente item a item.

### OASST — respostas humanas preferidas e rejeitadas

- A reimportação completa OASST1+OASST2 PT-BR concluiu com sucesso na execução 50897812635. Preserva os 411 caminhos de diálogo e 1.038 mensagens elegíveis já apurados, e agora também escreve `preferencias.jsonl` em trilha separada.
- Foram extraídos 779 pares com `human_rank`: OASST1 346 e OASST2 433. Somente respostas irmãs do mesmo prompt, com rank humano distinto, geram chosen/rejected. Todas as mensagens passam pelos mesmos filtros de revisão, idioma, exclusão, sintético, moderação e PII; prompt e ambas respostas recebem sanitização.
- Artefato `bach-openassistant-ptbr-candidate`, ID 17480800129, SHA-256 `3492c3997def7c1da4bdf0428b7f6e81f36e3ea3e8f6642566bc243adb1a11f1`. O manifesto registra licença Apache-2.0 e autorização de uso para as revisões fixadas; o relatório declara `preference_training_started=false` e `preference_dataset_separate_from_sft=true`.
- `preferencias.jsonl` é candidato para DPO futuro e não entra no SFT atual. O workflow `treinar-bachgpt-oasst-v2.yml` continua consumindo apenas `sft/conversas.jsonl`; não houve treino DPO.

### Validações

- Validação geral BACH AI: execução 50897812437, sucesso.
- Testes do fine-tuning/importador OASST: execução 50897812622, sucesso após corrigir a sanitização de telefones terminados por pontuação.
- Importação OASST: execução 50897812635, sucesso.
- Importação Gutenberg: execução 50896770621, sucesso.

### Limite que permanece

Os 14 textos Gutenberg não estão aprovados para treino e por isso não podem ser usados para atingir a escala mínima. Os dois candidatos SFT anteriores continuam reprovados em 0/31; os pares de preferência não corrigem, por si só, os pesos incoerentes. O guard padrão de 20 tokens BPE por parâmetro continua ativo. Não foi iniciado novo pré-treino, novo SFT ou DPO; nenhum checkpoint foi alterado, publicado ou aprovado. `artifacts/bach-chat/status.json` permanece `published=false` e `avaliacao/aprovacao.json` permanece `approved=false`.


## Bloqueio das rotas laterais OASST e do piloto sem preflight — 25/12/2026

A auditoria das rotas de workflow encontrou quatro caminhos que ainda podiam consumir o checkpoint/dados OASST, além do fallback removido da validação principal:

- `.github/workflows/ativar-bachgpt-v2-experimental.yml` podia substituir o núcleo publicado pelo checkpoint histórico OASST e disparar um novo Pages build.
- `.github/workflows/diagnosticar-transformer-independente.yml` baixava o artefato OASST automaticamente em push/PR.
- `.github/workflows/avaliar-bachgpt-bpe-fixed-baseline.yml` usava o checkpoint OASST como baseline de comparação.
- `.github/workflows/treinar-bachgpt-small-scale-ptbr.yml` baixava OASST como holdout e, apesar de registrar o corpus Gutenberg como `CANDIDATE_PREPARED_PENDING_STRICT_PREFLIGHT`, iniciava três treinamentos BPE sem executar o preflight estrito.

Os quatro jobs foram desativados com `if: false`, e os testes de regressão verificam esse bloqueio. O workflow legado `treinar-bachgpt-oasst-v2.yml` já estava desativado; agora ele também é coberto pelo teste. Nenhum checkpoint ou dataset foi baixado, ativado ou modificado por esta correção. A reativação exige nova revisão independente de direitos, aprovação formal dos dados, escala/diversidade e preflight estrito concluído.


## Bloqueio das duas rotas antigas de treinamento — 25/12/2026

A varredura dos workflows encontrou mais duas rotas que não respeitavam a quarentena/preflight:

- `.github/workflows/treinar-bachgpt-v2-sft-eos.yml` recebia um `oasst_run_id`, baixava o pacote OASST e treinava dois candidatos SFT EOS. A frase manual de autorização não substitui direitos comerciais nem revisão independente; por isso o job ficou desativado.
- `.github/workflows/treinar-bachgpt-gutenberg-v1.yml` preparava o corpus com estado `CANDIDATE_PREPARED_PENDING_STRICT_PREFLIGHT` e iniciava o pré-treino logo depois. O upload dos relatórios de preflight ocorria depois do passo de treino, sem executar o preflight estrito antes dos pesos. Essa rota v1 também ficou desativada.

Os testes de regressão agora exigem que ambos os jobs permaneçam com `if: ${{ false }}`. O fluxo futuro autorizado de pré-treino é o workflow base, que executa `scripts/preflight_strict_pretraining.py` antes do treino; o SFT próprio permanece condicionado a um corpus humano com direitos aprovados e ao preflight aprovado.

