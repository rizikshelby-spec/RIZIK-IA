# BACHGPT — causa do SFT, resultados comparativos e expansão de dados (2026-12-21)

## Diagnóstico atualizado

Os candidatos anteriores e os novos candidatos SFT foram preservados como experimentais. Nenhum está aprovado para o chat principal.

### Base pré-treinada nova

A execução 50875349309 concluiu com sucesso o pré-treino Gutenberg v2, exportou ONNX e passou pela comparação numérica ONNX Runtime/PyTorch.

Manifesto do candidato:
- Arquitetura: BACHGPT byte-BPE decoder v2.
- Parâmetros: 2.215.296.
- Vocabulário: 2.048; contexto: 220.
- Obras: 12 no total, 10 treino, 1 validação, 1 teste.
- Texto no split de treino: 3.462.230 bytes.
- Passos de pré-treino: 3.000.
- Equivalência ONNX/PyTorch e KV-cache: aprovada.

A quantidade de dados é o limite dominante que precisa ser atacado antes de repetir tuning de EOS. Como comparação de ordem de grandeza, 20 tokens por parâmetro para 2.215.296 parâmetros corresponderiam a aproximadamente 44.305.920 tokens. Os 3.462.230 bytes do split de treino são um teto absoluto, ainda que cada byte fosse um token; o BPE real gera menos tokens. A referência Chinchilla é uma heurística de escala, não uma regra exata para este modelo pequeno, mas mostra que o candidato está severamente subtreinado em relação à quantidade de dados disponível.

Referência: Hoffmann et al., "Training Compute-Optimal Large Language Models" (2022), https://arxiv.org/abs/2203.15556.

### Dados conversacionais OASST v2

O pacote importado contém 411 caminhos de conversa e 1.038 mensagens elegíveis, após os filtros de idioma pt-BR, revisão positiva, estado de exportação, exclusão, conteúdo sintético, moderação, integridade e PII.

A divisão externa independente foi:
- 329 conversas no conjunto de treino;
- 37 para validação externa;
- 45 para teste externo.

Dentro das 329 conversas de treino, a divisão interna do SFT produziu:
- 263 conversas de treino;
- 31 de validação;
- 35 de teste.

O manifesto do treinamento registrou 141.237 tokens supervisionados nas respostas da BACH no split interno de treino. Esse volume é insuficiente para corrigir, sozinho, uma base linguística que ainda gera sequências desconexas. Não enfraquecer os filtros de segurança ou de idioma para aumentar contagens artificialmente.

### Gutenberg PT-BR — quatro obras adicionais em quarentena

A execução 50887846842 terminou com sucesso e criou o artefato `bach-gutenberg-ptbr-review-candidates`, ID 17476275142 (670.877 bytes; SHA-256 `c02dea199d4061c1bad5dd0660df6c70e143e73fbc22dc61e8f097c4b5d35f2e`). O lote contém quatro transcrições:
- O Cortiço — Aluísio Azevedo, edição identificada como Brasil, 1897.
- O Atheneu (chronica de saudades) — Raul Pompéia, edição identificada como Brasil, 1888.
- A fallencia — Júlia Lopes de Almeida, edição identificada como Brasil, 1901.
- Innocencia — Visconde de Taunay, edição identificada como Brasil, 1906; a página também identifica o ilustrador Alfredo Norfini.

O relatório contém 1.616.679 caracteres limpos no total. Foram retirados 49 marcadores de ilustração (44 em O Atheneu, 5 em Innocencia). O Cortiço e A fallencia não tinham marcadores com os padrões de figura definidos. Os hashes SHA-256 do arquivo de origem e do texto limpo estão no manifesto.

**Quarentena obrigatória:** os quatro manifestos permanecem com `training_permission=false`, `commercial_use_allowed=false`, `checkpoint_distribution_permission=false` e `legal_reviewed=false`. A estimativa de domínio público brasileiro é apenas triagem temporal pelo art. 41 da Lei 9.610/1998, usando os anos de falecimento publicados no catálogo do Gutenberg; não constitui parecer jurídico, aprovação de edição ou validação de material editorial/terceiros. Estimativas registradas: Aluísio Azevedo — 01/01/1984; Raul Pompéia — 01/01/1966; Júlia Lopes de Almeida — 01/01/2005; Visconde de Taunay — 01/01/1970. No caso de Innocencia, as imagens associadas ao ilustrador não foram incluídas e ainda devem ser conferidas na revisão visual do texto.

A amostra continua necessitando revisão de epígrafes/citações de O Cortiço, OCR/transcrição, paratextos, legendas e procedência de edição. O artefato não altera o corpus ativo, tokenizer, checkpoint, SFT ou modelo publicado; `training_started=false`.

### Carolina PT-BR — primeira amostra em quarentena

A execução 50886198269 importou a taxonomia `pub` do Carolina 2.0.1 (commit de origem resolvido `55e63a519393c70a48dcfa14a558499c6bb0583b`) para revisão humana, sem treinar.

- Um fragmento/shard foi processado: 26 registros.
- 15 documentos foram extraídos como `Public-Domain-Candidate`; nenhum teve domínio público confirmado por licença individual.
- 7 registros foram rejeitados por possíveis dados pessoais e 4 por excederem o limite de tamanho.
- O manifesto marca `training_permission=false`, `commercial_use_allowed=false`, `legal_reviewed=false`; o relatório marca `training_started=false`.
- Amostras revelam formatação/OCR degradados em alguns documentos (por exemplo, títulos e números de edição corrompidos), exigindo inspeção linguística além da análise de direitos.

O pacote de revisão é o artefato `bach-carolina-review-candidates` (ID 17473359809, execução 50886198269). Ele deve permanecer em quarentena. O rótulo da taxonomia `public_domain_works` não prova que cada obra, edição ou elemento de terceiros esteja em domínio público. Não promover nenhum desses 15 documentos sem verificação item a item e correção de texto/PII. A segunda execução 50886184779 foi disparada pela própria alteração do workflow e gerou uma cópia redundante do mesmo lote; não é uma fonte de dados adicional.

### Reexecução corrigida e inspeção das prévias — 50885333622

A repetição do experimento com a correção de empacotamento terminou com sucesso em 21/12/2026. Os dois SFTs foram treinados, ambos mantiveram contexto 220 e tokenizer/base hashes exatos, os dois ONNXs foram exportados e a verificação de equivalência passou. O relatório, as prévias, os checkpoints, os ONNXs, os manifests, o NOTICE e a licença Apache-2.0 foram preservados no artefato `bachgpt-v2-eos-matched-sft-experiment`, ID 17474672248 (35.884.939 bytes; SHA-256 `f2fb97425cd5a48c4684da71e892631ffc833833e40a95e83126d605acc5701a`). Execução: https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/50885333622.

A inspeção direta das 10 prévias de validação de cada modelo confirmou saídas sem qualidade conversacional: repetições como “Aqui é uma pode ser um projogo...”, sequências de asteriscos e tokens/pedaços sem sentido. No candidato ponderado, algumas saídas terminam em EOS muito cedo, inclusive uma resposta vazia. Portanto, a maior taxa de EOS (45,16%) representa apenas maior frequência de parada, não respostas corretas.

Resultado final do SFT v2: pipeline e exportação concluídos, candidatos guardados, gate reprovado em ambos (0/31 casos). Os status individuais dos dois artefatos dizem `published=false`; nenhum candidato foi publicado. O gate central `avaliacao/aprovacao.json` permanece `approved=false`. Não alterar `artifacts/bach-chat/status.json`, `artifacts/bach-core/experimental-status.json` ou qualquer rota de produção para apontar a esses SFTs.

### Comparação pareada EOS — execução 50879206559

Ambos os candidatos usaram:
- o mesmo checkpoint base Gutenberg v2;
- o mesmo tokenizer Byte-BPE v2;
- contexto 220, sem interpolação posicional;
- o mesmo arquivo SFT e a mesma divisão;
- exportação ONNX verificada numericamente.

Resultados:

| Métrica | Controle EOS 1.0 | EOS ponderado 4.0 |
|---|---:|---:|
| Loss de validação | 4,75417 | 4,75597 |
| Loss de teste | 4,72805 | 4,73131 |
| Respostas com EOS | 3/31 (9,68%) | 14/31 (45,16%) |
| Verificações aprovadas | 7/83 (8,43%) | 6/83 (7,23%) |
| Casos aprovados | 0/31 | 0/31 |
| Gate de qualidade | reprovado | reprovado |

Conclusão: peso EOS 4.0 melhorou a frequência de encerramento, mas não a qualidade das respostas. O controle EOS 1.0 teve perdas e verificações ligeiramente melhores; ambos continuam reprovados. Não aumentar o peso EOS como solução principal.

### Falha de empacotamento e correção

A execução 50879206559 terminou como failure somente depois de concluir os dois treinos, exportar os dois ONNXs, rodar os dois benchmarks e produzir a comparação. A etapa de preservação tentou copiar arquivos que o preparador OASST não criava: `NOTICE.txt` e `LICENSE-APACHE-2.0.txt`.

Correção aplicada no commit `f294703f731f6e066e7428a6928e0cfad88fbb3a`:
- gerar NOTICE a partir do manifesto de fontes e revisões reais OASST;
- obter o texto oficial Apache-2.0;
- verificar que os dois arquivos existem antes de copiar;
- preservar os candidatos sem publicar.

A execução 50885333622 foi disparada usando o artefato Gutenberg já preservado da execução 50875349309 e o pacote OASST da execução 50837345500. Ela não repete o pré-treinamento.

## O que fazer antes de treinar novamente

1. Preservar o relatório completo, previews, hashes e os dois candidatos SFT quando o workflow corrigido terminar.
2. Não escolher EOS 4.0 como vencedor: ele apenas aumenta a taxa de parada, e ainda falha em qualidade.
3. Aumentar primeiro a diversidade e o volume de texto em português licenciado e revisado, em vez de repetir passos sobre as mesmas 10 obras.
4. Acrescentar fontes conversacionais humanas autorizadas separadamente do pré-treino, porque texto de livros/artigos ensina distribuição linguística, mas não formato de instrução e diálogo.
5. Manter validação e teste por obra/família/origem, completamente fora do treino. Não mover holdouts para treino apenas para aumentar o volume.
6. Recalcular tokens reais do corpus com o tokenizer BPE de produção e registrar tokens vistos, tokens únicos, duplicação, bytes e famílias de origem em cada manifesto.
7. Expandir a avaliação independente com respostas legíveis, matemática, lógica, código, factualidade, continuidade, recusa, ferramentas e robustez em pt-BR; gate automático e revisão humana são ambos obrigatórios.

## Fontes para expansão — regras de seleção

- SciELO: a política informa CC-BY como padrão para artigos de periódicos indexados após 2015; periódicos mais antigos podem manter outras licenças. Aceitar somente artigo individual com CC-BY/CC0 expressa no PDF/XML e registrar DOI, autores, versão, licença e hash. https://www.scielo.org/pt-br/sobre-o-scielo/declaracao-de-acesso-aberto/
- BNDigital: a Biblioteca informa que disponibiliza obras em domínio público ou com autorização do titular. Revisar cada obra, edição, tradução e conteúdo de terceiros e preservar a referência "Acervo da Fundação Biblioteca Nacional – Brasil". Não importar o acervo inteiro. https://bndigital.bn.gov.br/orientacoes-de-uso-de-arquivos-digitais/
- Common Voice: a documentação declara os textos/frases dos datasets de idioma sob CC0, mas o material é principalmente frase curta de leitura e não conversa. Usar apenas versão PT-BR identificada, respeitar o acesso/termos do Mozilla Data Collective, excluir áudio e dados de falantes e revisar a representatividade linguística. https://common-voice.github.io/common-voice-docs/en/contribute/guidelines/sentences/ e https://common-voice.github.io/common-voice-docs/en/datasets/
- Corpus Carolina: não usar o pacote inteiro. A documentação informa licenças múltiplas por documento e cabeçalho CC BY-NC-SA; qualquer subconjunto exigiria filtro item a item e revisão das condições. https://corpuscarolina.ime.usp.br/pt-br/docs

## Regras de promoção

- O modelo-base pré-treinado não é um assistente conversacional aprovado.
- Não usar conversas sintéticas externas ou conteúdo do lote antigo marcado como gerado por IA.
- Não aumentar contexto durante SFT sem um experimento arquitetural separado.
- Não promover apenas porque a loss caiu, o processo concluiu ou o ONNX exportou.
- Publicação exige gate conversacional aprovado, avaliação externa não vista no treino, revisão linguística humana e aprovação do hash ONNX exato.
- Manter `artifacts/bach-chat/status.json` como não publicado e `avaliacao/aprovacao.json` como aprovado=false até que todos os critérios sejam satisfeitos.

## Nova expansão de candidatos e dados de preferência — 21/12/2026

### Gutenberg — revisão ampliada

O importador foi expandido para 19 registros brasileiros. A execução 50896770621 processou 14 textos íntegros (4.632.874 caracteres) e rejeitou cinco antes de preservar o pacote de textos: #69239 por conteúdo curto/baixa densidade de letras e #24190, #28691, #29161 e #63606 por wrapper/metadata residual. O filtro foi mantido; as rejeições foram registradas separadamente, sem abortar os demais candidatos. Artefato ID 17478944558, SHA-256 `b986867187fed3c468301c44d72b96836bfedb477059c2ead2757b7b9f66db07`. Os 14 manifestos continuam em quarentena e não afetam corpus ativo, tokenizer ou checkpoint.

### OASST — trilha de preference optimization isolada

O importador OASST agora gera `preferencias.jsonl` ao lado de `conversas.jsonl`. A nova função `build_preference_pairs` só compara respostas assistant irmãs do mesmo prompt PT-BR se há rank humano distinto ou quality agregada distinta, e aplica os filtros de revisão, exclusão, não-sintético, moderação e sanitização aos três campos. Empates não geram vencedor artificial. A extração real produziu 779 pares `human_rank` (OASST1 346; OASST2 433), além dos 411 caminhos/1.038 mensagens elegíveis do candidato existente. Artefato ID 17480800129, SHA-256 `3492c3997def7c1da4bdf0428b7f6e81f36e3ea3e8f6642566bc243adb1a11f1`.

O conjunto de pares não é consumido pelo SFT: o workflow de preparação existente segue usando somente a partição `sft/conversas.jsonl`. O novo arquivo fica reservado para uma futura experiência DPO, depois que houver uma base conversacional aprovada. O relatório indica `preference_training_started=false` e `preference_dataset_separate_from_sft=true`. Não houve treinamento DPO.

A correção final de telefone permitiu remover números que terminam em pontuação de frase, sem capturar decimais ou datas. A execução de testes do fine-tuning 50897812622 passou, a importação OASST 50897812635 passou e a validação geral 50897812437 passou.

### Decisão

Não foi iniciado outro pré-treino nem outro SFT: os novos textos Gutenberg permanecem com permissões falsas, e os pesos conversacionais existentes falharam no gate 0/31. O arquivo DPO é uma nova fonte de sinal humano, não uma aprovação dos pesos. O guard do pré-treino, o gate de publicação e o status `published=false` permanecem intactos.


## Auditoria ampliada do SFT e alinhamento da inferência — 21/12/2026

### Dados reais do pacote OASST v2

A leitura do artefato `bach-openassistant-ptbr-candidate` (execução 50837345500, ID 17454505434, SHA-256 `ebff93c186ecef100c8f5f6f9d7caf9a413d3cc39962a836f5638f4900565d0d`) e dos manifests do treinamento confirma:

- 411 conversas candidatas, distribuídas em 209 caminhos OASST1 e 202 OASST2.
- 520 mensagens de usuário e 520 mensagens de assistente; há conversas de 2, 4 e 6 mensagens.
- Categorias: diálogo geral 170; programação 72; escrita 60; ciências 41; matemática 32; jogos 20; tecnologia 16.
- Divisão externa por perguntas/árvores/famílias: 329 treino, 37 validação, 45 teste.
- O SFT faz uma segunda divisão dentro das 329 conversas de treino: 263 treino, 31 validação e 35 teste.
- A base do SFT recebeu 141.237 tokens supervisionados de assistente no treino interno. Esse total não é o volume de pré-treino e não pode ser somado ao número de tokens literários para alegar que a base passou no gate de escala.

Na inspeção do conjunto original, não foram encontrados pares de conversa completos nem transcrições completas duplicados. Houve uma repetição de uma mensagem de usuário isolada e uma de uma mensagem de assistente isolada; isso não equivale a duplicação integral de uma conversa. A separação por componentes conectados mantém perguntas e famílias de origem/autoria/tarefa/estrutura sem cruzamento entre treino, validação e teste.

### O que a auditoria do código SFT demonstrou

A função `encode_conversation` serializa os turnos com os marcadores `Usuário:\\n` e `BACH:\\n`. O marcador do papel e o texto do usuário ficam fora da loss; o conteúdo de cada resposta assistant, sua quebra de linha e um EOS terminal recebem loss. O código usa janelas de contexto com alvos não sobrepostos, para que cada alvo assistant seja supervisionado uma vez.

`masked_loss_components` aplica a cross-entropy apenas onde a máscara assistant é ativa. O peso opcional de EOS altera somente os alvos EOS. Os testes existentes cobrem pergunta mascarada, todos os turnos assistant em diálogos de múltiplos turnos, respostas longas e EOS supervisionado. Portanto, a auditoria do código e dos testes **não encontrou uma falha estrutural na máscara assistant-only**.

Foi adicionada a ferramenta `scripts/auditar_sft_bach.py` e seus testes. O relatório mede contagens por origem/categoria, distribuição de tamanho de perguntas e respostas, mensagens/turnos vazios, duplicações, famílias, separação dos splits, tokens assistant esperados, tokens realmente cobertos pela máscara e alvos EOS. O workflow SFT executa essa auditoria no conjunto preparado e guarda o JSON antes de qualquer tentativa de treinamento. A cobertura da máscara precisa ser exatamente 100%.

### Causa de formato encontrada na integração de inferência

Embora o SFT treine nos marcadores separados por nova linha, a montagem normal do prompt em `bach_cognition.js` usava formas como `Usuário: pergunta` e `BACH: resposta`, com espaço na mesma linha. Além disso, colocava orientações/contexto antes do transcript em vez de serializar tudo dentro de um turno de usuário. Isso cria um prefixo diferente daquele visto pelo treinamento.

Outro detalhe: o treinamento insere um token EOS real depois de cada resposta assistant. O histórico textual do chat não continha o token especial EOS entre respostas anteriores. Antes, o runtime tokenizava o marcador de histórico como texto comum ou simplesmente não marcava a fronteira terminal.

Correção implementada na branch de alinhamento:

- `serializeSFTPrompt` gera os mesmos marcadores e quebras de linha do treino.
- Orientações, memória, evidências e a pergunta atual são reunidas dentro do conteúdo do turno user; o transcript continua alternando user/assistant.
- Cada resposta assistant anterior recebe um sentinel interno de fronteira.
- `bach_runtime.js` converte esse sentinel diretamente no ID EOS do tokenizer, antes da inferência. O sentinel nunca é tokenizado como texto.
- O runtime recusa esse marcador quando o tokenizer não declara um EOS válido.
- Foram adicionados testes do runtime para verificar EOS no ID correto, ausência de alteração à tokenização normal e bloqueio quando EOS falta; o teste da cognição verifica o EOS no histórico.

Isso corrige uma divergência de distribuição entre treino e inferência. É uma correção necessária, mas não prova que ela sozinha fará a BACH passar no benchmark conversacional.

### Escala da base e bloqueio de novos SFTs

O checkpoint-base preservado está no artefato ID 17471332421, produzido pela execução 50875349309. Seu manifesto registra 2.215.296 parâmetros, 10 obras de treino, 3.462.230 bytes no split de treino, contexto 220 e vocabulário 2.048. **Esse manifesto não registra `train_tokens`, `train_tokens_per_parameter` nem aprovação do gate mínimo de escala.**

A execução que produziu esse artefato usou o commit `5b3edb4922dc2fe6100898ebf24bd7dc41d4067d`; o workflow e o motor naquele commit ainda não continham a verificação atual de escala de 20 tokens por parâmetro. Portanto, não se deve tratar esse artefato histórico como prova de aprovação no gate atual.

O workflow de pré-treino atual exige registro de tokens efetivamente contados com o tokenizer e aprovação do gate configurado (20 tokens/parâmetro). O workflow SFT foi endurecido para:
1. auditar e preservar o relatório real do OASST;
2. conferir o volume de tokens da base no manifesto;
3. bloquear SFT se a base não comprovar `minimum_train_scale_gate_passed=true` e a razão tokens/parâmetro exigida.

O objetivo é evitar novo ciclo de fine-tuning numa base cuja escala de pré-treino não está demonstrada. Os textos Gutenberg e Carolina adicionais continuam em quarentena; não são usados para ultrapassar o gate sem revisão individual e autorização.

### Estado das correções

As alterações estão isoladas na branch `fix/sft-audit-and-prompt-alignment-20261221`. Não houve novo pré-treino, novo SFT, alteração de checkpoint, merge em `main`, publicação nem ativação no chat principal. O próximo CI precisa aprovar os testes da auditoria, do serializador e do sentinel EOS. Mesmo com CI verde, o benchmark conversacional independente e a revisão humana continuam obrigatórios.
