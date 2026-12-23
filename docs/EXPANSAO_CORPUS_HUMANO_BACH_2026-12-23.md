# Expansão autorizada e diversidade de dados da BACH — 23/12/2026


> **Reconciliado com a proposta canônica:** para a partição por obra/autoria, esta PR não define mais um split concorrente. A PR #170 é a única proposta consolidada atual e permanece draft/quarentena, com todas as permissões dos candidatos false. Nela, *Cantos* e *Historias Brazileiras* são treino candidato; *A Pata da Gazella* / José de Alencar é validação candidata; *O Cortiço* / Aluísio Azevedo é teste candidato; *A Escrava Isaura* e *O Atheneu* ficam em HOLD. As permissões e o corpus ativo não mudam por esta atualização.

> **OASST atualizado:** com a semente vigente `20261223`, a reauditoria reproduzível registrou 411 entradas, split externo 333/39/39 e split interno 266/33/34, com 152.176 tokens-alvo assistant no treino interno. Os valores históricos 329/37/45 e 263/31/35 da semente `20261221` ficam substituídos para o preflight atual. O gate continua bloqueado: faltam 234 conversas e 347.824 tokens assistant.

## Decisão desta etapa

A expansão foi separada em três trilhas: (1) textos longos para pré-treinamento, (2) diálogos humanos originais para SFT e (3) recursos de linguagem que podem ser úteis, mas ainda precisam de revisão de escopo/licença. Nenhum candidato descrito aqui foi promovido ao corpus ativo.

**Nenhum SFT foi iniciado.** Nenhum checkpoint, tokenizer, corpus ativo, arquivo de publicação ou status de aprovação foi alterado.

## Estado verificado antes da expansão

### Pré-treinamento

- A base principal preservada tem 2.215.296 parâmetros.
- O corpus combinado anterior tinha 12 obras Gutenberg e 11 atos oficiais, com divisão por obra inteira.
- A auditoria literária identificou apenas duas autorias em treino (Machado de Assis e Lima Barreto) e concentração de 88,26% dos caracteres literários em Machado de Assis.
- A referência operacional escolhida pelo projeto é de 20 tokens BPE de treino por parâmetro. Para 2.215.296 parâmetros, isso equivale a 44.305.920 tokens. É um critério interno de escala, não uma garantia universal de qualidade.
- A auditoria também exige metadados de gênero, integridade de hash, ausência de duplicações e autoria inédita nos conjuntos de validação e teste.

### SFT conversacional

O pacote OASST1 + OASST2 usa as revisões imutáveis autorizadas em 21/12/2026. A importação de origem registrou 411 caminhos de conversa e 1.038 mensagens elegíveis, além de 779 comparações de preferência; o processo acrescentou exemplos humanos rank-0 após deduplicação e chegou a 552 exemplos candidatos para preparação SFT.

**Preflight real mais recente (run 51277501419, artefato bach-oasst-v2-prepared-sft-candidate):**
- 552 exemplos de entrada;
- apenas 5 famílias independentes de autoria;
- maior família: 548 exemplos (99,2754%);
- fora da maior família: no máximo 4 exemplos;
- validação/teste externos exigidos: pelo menos 25 exemplos cada (50 no total);
- resultado: blocked_insufficient_author_holdouts;
- nenhum arquivo sft/conversas.jsonl foi criado, sft_ready=false, training_started=false e quality_approval=false.

Os antigos números de split (329/37/45) foram produzidos antes do gate de autoria independente e não são holdouts válidos para aprovação. A política atual mantém cada autor de resposta assistant em um único conjunto; não se deve trocar a semente nem dividir a família grande para forçar um resultado.

A licença Apache-2.0 e a autorização interna do proprietário cobrem somente as duas revisões fixadas no manifesto OASST. Isso não se estende automaticamente a outros datasets nem substitui um parecer jurídico independente.

## 1. Reconciliação dos candidatos Gutenberg

A auditoria identificou dois pacotes de quarentena que **não podem ser somados**:

- O pacote de 14 obras do workflow `bach-gutenberg-ptbr-review-candidates` (run `50898524396`) processou 14 arquivos e rejeitou cinco. Todos os textos continuam em quarentena e sem permissão de treino, uso comercial ou distribuição de checkpoint.
- O pacote de cinco obras desta branch contém os eBooks `74854, 62525, 74475, 68541 e 67831`, que já estão dentro do pacote de 14. Portanto, não são cinco obras adicionais nem devem aumentar a contagem de documentos/autores.

A comparação dos artefatos mostrou que os cinco pares de arquivos têm hashes de origem diferentes. Após normalizar apenas whitespace e comparar tokens, os eBooks `67831, 74475 e 74854` ficaram textualmente equivalentes; `62525` e `68541` tinham marcadores de ilustração em um dos pacotes. Isso indica deriva de versão/limpeza, não cinco novas obras. Nenhum dos dois artefatos é considerado aprovado.

Para reduzir a divergência, o importador desta branch foi atualizado para usar o mesmo `clean_payload` do importador Gutenberg principal, remover marcadores de figuras e recuperar do domínio oficial `www.gutenberg.org`. A CI precisa confirmar novamente os hashes do arquivo bruto e do texto limpo. Até essa reconciliação terminar, o pacote de 14 obras permanece a referência de revisão bibliográfica, e o de cinco funciona somente como verificação cruzada em quarentena.

A revisão individual das 14 obras já registra ressalvas que impedem promoção automática: diferenças de edição, anúncios e paratextos editoriais, marcadores de ilustração, transcrição/OCR, citações e contribuições de terceiros; os cinco itens rejeitados continuam excluídos. A proposta de splits está no dossiê Gutenberg separado e só poderá ser aplicada depois de aprovação de cada obra/edição e atualização do rights registry.

**Resultado desta etapa:** 14 obras processadas no pacote principal, cinco arquivos rejeitados e cinco IDs sobrepostos no pacote auxiliar. A quantidade incremental confirmada por esta sobreposição é **zero**. Nenhum texto foi copiado para o corpus ativo e nenhuma permissão foi concedida.

## 2. Fontes de conversação humana em avaliação

### Conversa Brasileira — candidato para linguagem conversacional, não SFT de instruções

O recurso da COERLL/University of Texas apresenta 35 transcrições de diálogos entre brasileiros. A descrição informa que os cenários não são diálogos roteirizados: são encenações de situações, com turnos, reformulações, pedidos de esclarecimento, pausas e expressões naturais. A página da COERLL declara licença CC-BY; páginas de transcrição individuais também exibem a marca CC BY, mas a versão exata precisa ser confirmada.

Uso proposto, se aprovado após inspeção: texto de conversação humana em uma trilha de pré-treinamento linguístico, preservando autor, instituição, fonte e atribuição. Regra: não converter automaticamente os participantes A/B em mensagens `user`/`assistant`: são interações pessoa-pessoa e não ensinam, por si só, o comportamento de um assistente. A página lista PDFs com traduções, comentários e notas; examinar cada arquivo, confirmar o texto de licença e remover citações, letras de música e outros materiais de terceiros sem autorização compatível. A versão exata da licença e a permissão para o uso pretendido precisam ficar documentadas no manifesto.

### Pirá — candidato de QA humana, bloqueado por direitos das fontes de apoio

O README/Hugging Face card do Pirá declara CC BY 4.0 e o conjunto contém aproximadamente 2.258 conjuntos de perguntas e respostas em português e inglês, com avaliações e paráfrases humanas. Há, porém, uma divergência a resolver: o arquivo `LICENSE` no repositório upstream contém o texto CC0 1.0, enquanto o README do dataset declara CC BY 4.0. A equipe precisa confirmar qual licença rege os arquivos efetivos do dataset e suas diferentes partes.

A metodologia descrita pelos autores informa que voluntários criaram perguntas e respostas usando 3.891 resumos de artigos Scopus e 189 trechos de relatórios da ONU. O dataset inclui também traduções automáticas de textos de apoio e paráfrases automáticas. Não usar essas partes como respostas humanas. Mesmo para campos escritos por voluntários, é necessário obter confirmação dos responsáveis de que a licença cobre a reutilização das perguntas/respostas derivadas dos textos-fonte e de que o uso comercial e treinamento de modelos estão autorizados. A própria documentação menciona que Scopus limita a mineração de texto a pesquisa não comercial em instituições assinantes; os termos da ONU também impõem restrições à reprodução e a obras derivadas. Por isso, **Pirá fica bloqueado** até a clarificação escrita da licença e a autorização específica dos responsáveis para reutilização comercial e treinamento de modelos.

### Mozilla Common Voice 26.0 — escopo aprovado não é SFT textual

O registro HARUNEXA para Common Voice Scripted Speech 26.0 PT-BR documenta aprovação humana em nível de dataset para ASR, mas afirma que o arquivo local não foi baixado, o hash não foi conferido, a varredura de privacidade não foi executada e o texto continua bloqueado. Essa aprovação não pode ser ampliada automaticamente para pré-treinamento textual, e muito menos para SFT conversacional. Sentenças curtas não são diálogos. Qualquer uso textual futuro exige aprovação de escopo, release/arquivo exatos, hash e revisão de privacidade.

### Fontes que permanecem excluídas

- OASST continua como o principal conjunto humano autorizado; não reimportar os mesmos arquivos para contar como novos exemplos.
- C-ORAL-BRASIL II/TalkBank permanece excluído pelas restrições registradas no catálogo do projeto para LLMs e uso comercial.
- Datasets declarados sintéticos ou com respostas/paráfrases geradas por modelos externos permanecem fora do SFT humano.
- Mensagens privadas de WhatsApp, Discord ou redes sociais não entram sem consentimento específico de todos os participantes e revisão de privacidade.

## 3. Aumentar diálogos humanos próprios para SFT

O preflight real da BACH configura estes mínimos operacionais:

- 500 conversas no split interno de treino;
- 500.000 tokens supervisionados de respostas assistant, contados com o tokenizer oficial;
- pelo menos cinco categorias no treino;
- pelo menos duas fontes aprovadas;
- holdouts externos de validação e teste com pelo menos 25 conversas cada;
- proveniência e hashes correspondentes aos arquivos efetivamente treinados;
- base de pré-treino aprovada no gate de escala de tokens por parâmetro;
- nenhum vazamento dos 31 casos do benchmark congelado.

A reauditoria atual (seed 20261223) tem 266 conversas no split interno de treino e 152.176 tokens supervisionados; portanto, falha nos mínimos de volume. Mantido o comprimento médio atual (aproximadamente 537 tokens supervisionados por conversa interna), seriam necessárias cerca de 931 conversas no split interno de treino para alcançar 500.000 tokens. Considerando a taxa de retenção observada nas divisões anteriores, isso corresponderia a aproximadamente 1.455 conversas de origem no total, ou cerca de 1.044 novas além das 411 atuais. É uma estimativa de dimensionamento, não uma meta legal ou um substituto para a contagem real; diálogos mais longos e variados alteram o número.

O caminho preferido é coletar conversas originais criadas por participantes que autorizem expressamente o uso para treinamento e operação comercial da BACH. O guia `corpus_conversas/contribuicoes_humanas/README.md` define a estrutura e as verificações necessárias. Não usar conversas privadas simplesmente exportadas de um aplicativo, nem transformar diálogos pessoa-pessoa em mensagens de assistente sem que os autores tenham escrito aquelas falas para esse papel.

## 4. Fluxo de execução obrigatório

1. Revisar os cinco textos candidatos e confirmar exatamente cada edição, conteúdo, autoria, gênero, licença e direitos de terceiros.
2. Obter aprovação documentada obra por obra e atualizar o rights registry; não marcar permissões por inferência.
3. Executar o workflow manual de expansão para obter os textos em quarentena; revisar arquivos, hashes, repetições e amostras.
4. Coletar novos diálogos SFT de autoria humana, obter autorização de todos os participantes, redigir PII e realizar revisão humana independente.
5. Separar famílias de origem/autoria/tarefa/estrutura antes de criar treino e holdouts; preservar os holdouts externos.
6. Construir o manifesto final e executar o auditor real de qualidade, diversidade, escala e permissões.
7. Executar o preflight real nos arquivos exatos que seriam treinados. Se falhar em qualquer gate, não executar SFT.
8. Só depois de preflight aprovado, executar um SFT de controle e preservar todos os checkpoints.
9. Avaliar generalização em exercícios novos e independentes.
10. Rodar os 31 casos congelados somente como teste, nunca como treino, RAG ou geração de exemplos.
11. Revisão humana independente e aprovação do hash ONNX exato antes de qualquer publicação.

## 5. Estado técnico e bloqueios reais

### Compreensão e continuidade
- A PR #175 integrou parser geral de instruções, extração de restrições/formatos, continuidade por contexto, auditoria de coerência e auditoria conservadora de português brasileiro.
- CI da aplicação, núcleo generativo e teste real do site passaram no SHA `738770720e773ca63d65c2b3f001c0d72d1213fe`.
- Essas mudanças são da camada de aplicação e dos testes; não alteram pesos do Transformer nem constituem aprendizagem por SFT.

### Diálogos humanos OASST
- A importação e os testes do pipeline OASST1/OASST2 passaram, mas o preflight de preparação real retornou `blocked_insufficient_author_holdouts`.
- Foram considerados 552 exemplos após deduplicação/seleção; há cinco componentes de autoria, dos quais um contém 548 exemplos. Só quatro exemplos ficam fora da maior família.
- O preflight exige pelo menos 25 exemplos em cada holdout externo (50 no total). A base não tem famílias suficientes; não é correto quebrar o componente principal para forçar o split.
- O candidato permanece em quarentena, sem `sft/conversas.jsonl`, sem treino e com `training_started=false`. A CI verde confirma que o bloqueio foi detectado e preservado; não significa que os dados foram aprovados.

### Coleta humana própria
- Foi criado um plano operacional para 1.200 diálogos originais PT-BR, organizados em 20 grupos de autoria de resposta assistant com 60 diálogos por grupo: 16 grupos para treino, dois para validação e dois para teste.
- A projeção do particionador em dois estágios é de 720 candidatos para treino interno, 120 para validação externa e 120 para teste externo, antes dos gates de qualidade e contagem real de tokens.
- O plano cobre dez categorias, consentimento de todos os participantes, revisão independente de qualidade/direitos/escopo comercial/privacidade e exclusão de material gerado ou traduzido por IA.
- **Nenhuma conversa própria foi coletada ou aprovada ainda.** O protocolo não cria exemplos sintéticos nem altera permissões.

### Gutenberg
- O pacote bibliográfico principal tem 14 obras processadas e cinco itens rejeitados; todas as obras processadas permanecem em quarentena e sem permissão para treinamento.
- Os cinco IDs usados pelo script auxiliar desta PR (`74854`, `62525`, `74475`, `68541`, `67831`) já constam nesse lote principal. Portanto, o pacote auxiliar é exclusivamente um cross-check de bytes/limpeza/hashes; sua contribuição incremental é **zero obra e zero autoria**.
- O importador auxiliar foi ajustado para usar o mesmo `clean_payload` do importador Gutenberg principal, removendo wrappers e marcadores de figuras antes de calcular o hash. A CI deve confirmar essa reconciliação.
- Nenhuma obra dos dois pacotes foi copiada para o corpus ativo e nenhuma permissão foi promovida.

### Escala de pré-treinamento
- O checkpoint-base tem 2.215.296 parâmetros. O requisito operacional de 20 tokens BPE por parâmetro equivale a 44.305.920 tokens de treino.
- A auditoria do corpus candidato anterior contou 1.676.586 tokens BPE de treino (3,784% do requisito; déficit de 42.629.334). Essa contagem é do corpus candidato, não prova de que o checkpoint atual foi treinado com esse volume.
- O manifesto do checkpoint atual não registra `train_tokens`, `train_tokens_per_parameter` nem `minimum_train_scale_gate_passed=true`; portanto, o gate de escala do checkpoint não passou.

### Decisão
- Nenhum SFT novo foi iniciado e nenhum checkpoint/peso foi alterado.
- Os 31 casos congelados não foram usados para desenvolvimento, treino, RAG, ajuste de prompt ou criação de exemplos; a avaliação final ainda não foi executada.
- A aprovação do SFT continua bloqueada até existirem dados humanos suficientes com autoria independente, holdouts válidos, permissões comprovadas, contagem BPE real e preflight integral aprovado.

## 6. Atualização de fontes humanas e auditoria cruzada (23/12/2026)

### Candidato COERLL — Conversa Brasileira

A página oficial da COERLL identifica uma coleção de 35 transcrições de diálogos entre brasileiros, com turn-taking, reformulações e pedidos de esclarecimento, e declara CC-BY. As conversas são encenações/role-play entre duas pessoas, descritas como não roteirizadas. O candidato foi registrado para possível uso de texto PT-BR em uma trilha de pré-treinamento linguístico, condicionado à inspeção da versão exata do PDF/transcrições, hash, atribuição e remoção de traduções/notas ou conteúdo de terceiros que não esteja coberto. **Não é SFT user/assistant**: não reclassificar falas pessoa-pessoa como respostas de assistente. Nenhuma permissão foi promovida.

### Candidato comercial de fala espontânea — SpeechDataAI

O cartão público de SpeechDataAI descreve 2.000 horas, 200 falantes, conversas espontâneas entre duas pessoas, transcrições alinhadas e verificadas por humanos, com consentimento comercial dos falantes e licença comercial para treinamento de ASR/TTS/voice AI. O conteúdo não está hospedado; amostras são fornecidas por solicitação, e o preço publicado é US$65 por hora. Registrado como **candidato sujeito a orçamento e contrato escrito**; não houve compra, pedido de amostra ou autorização financeira. Mesmo com licença comercial, as conversas são pessoa-pessoa e não podem ser convertidas automaticamente em alvos assistant SFT.

### Pirá — bloqueado por direitos de textos de apoio

Pirá 2.0 apresenta QA em português e inglês, com avaliações e paráfrases humanas; o cartão declara CC BY 4.0. A documentação também informa dependência de resumos Scopus e relatórios ONU e inclui traduções/paráfrases automáticas. A licença do pacote não prova, por si só, direitos comerciais sobre os materiais de apoio ou sobre as respostas derivadas. Há ainda divergência entre a licença indicada no README e o arquivo LICENSE observado na revisão. Permanece bloqueado até clarificação escrita dos autores/titulares, exclusão das partes automáticas e documentação de permissões por fonte.

### Fontes excluídas da trilha humana

- **TalkEx / Brazilian Customer Service Conversations:** o dataset derivado rotula 676 exemplos como “originais” e 1.444 como gerados por Claude. Porém, o próprio autor do dataset upstream descreve o conjunto brasileiro de atendimento como conversas sintéticas que simulam interações reais. “Original” no dataset derivado não significa autoria humana. Não classificar esse material como diálogo humano nem usá-lo como respostas humanas de SFT, mesmo que o cartão declare Apache-2.0.
- **PortugueseChat:** licença CC BY-NC 4.0 e descrição de tradução de no_robots; incompatível com o requisito comercial e não é originalmente escrito em PT-BR.
- **ASR-BPCSC:** licença CC BY-NC-ND 4.0; incompatível com uso comercial e adaptação para treinamento.
- **C-ORAL-BRASIL/TalkBank:** mantém-se bloqueado segundo o catálogo de fontes pela ausência de permissão comercial abrangente e pelos limites de autorização de gravações.

### Pré-treinamento: escala medida, não escala treinada

O orçamento BPE v2 do corpus longo candidato registra 23 documentos/23 fontes e 1.676.586 tokens BPE exatos no split de treino, com tokenizer byte-BPE v2, vocabulário 2.048, contexto 220 e 2.215.296 parâmetros de referência. O gate interno do projeto exige 20 tokens por parâmetro: 44.305.920 tokens. O conjunto medido cobre 3,784% dessa referência e fica 42.629.334 tokens abaixo (aproximadamente 26,4 vezes o volume atual).

Esse orçamento é uma contagem do **candidato textual**, não uma prova de que o checkpoint ativo foi treinado com esses tokens. O manifesto do checkpoint atual registra apenas 920.103 bytes de treino em 17 documentos e não registra train_tokens_per_parameter nem minimum_train_scale_gate_passed=true. Portanto, o gate de escala do checkpoint falha; nenhum pré-treino ou SFT foi iniciado nesta etapa.

### Conclusão operacional

- Diálogos humanos disponíveis e com licença/consentimento registrados não são suficientes, ainda, para criar holdouts de autores independentes.
- OASST fica bloqueado pelo split de autoria (5 famílias, sendo uma com 548 dos 552 exemplos).
- Os cinco IDs Gutenberg rechecados são sobreposição do lote de 14 obras, não expansão incremental; permanecem em quarentena. Os diálogos próprios continuam apenas no plano de coleta, sem conversas coletadas.
- O gate de escala do checkpoint não passou.
- Não executar SFT até que o relatório real mostre holdouts externos suficientes, volume de respostas assistant, categorias, fontes e permissões aprovadas, e o checkpoint passe o gate de escala.
- Os 31 casos congelados permanecem fora de treino, RAG, geração de exemplos e ajuste de prompt; a avaliação final ainda não foi executada.

## 7. Triagem adicional de QA em português — não confundir com diálogo humano

A revisão encontrou alguns conjuntos de perguntas e respostas em português com utilidade potencial para avaliação ou recuperação, mas nenhum deles foi promovido a SFT humano nesta etapa.

- **Quati (CC BY 4.0 declarado no cartão):** o projeto descreve passagens em português e consultas/tópicos criados por falantes nativos. É um recurso de recuperação de informação, não um conjunto de respostas redigidas por assistentes humanos. A ficha descreve versões de 1M e 10M passagens, e apenas 50 tópicos com qrels de validação anotados; o exemplo de passagem contém conteúdo associado a fontes externas como ClueWeb22. O uso possível é avaliação de compreensão de consultas e recuperação, depois de fixar o commit, confirmar a proveniência/licença das passagens e revisar quem anotou os qrels. Não converter consultas em prompts SFT nem assumir que a licença do agregador resolve direitos de cada passagem.
- **FaQuAD (CC BY 4.0 declarado no cartão):** reúne 900 perguntas e 249 passagens de documentos de uma faculdade de computação de universidade federal e de artigos Wikipedia. A ficha deixa sem detalhes o processo de anotação, quem são os anotadores e a revisão de informações pessoais. Fica como candidata a avaliação independente de compreensão leitora extrativa após auditoria da autoria das perguntas, das fontes e dos direitos por documento; não é diálogo user/assistant.
- **ECQuAD:** a descrição do Zenodo fala em perguntas anotadas por crowdworkers sobre descrições de produtos, em formato SQuAD v2. Não foi possível confirmar a licença efetiva do arquivo nem os direitos sobre as descrições comerciais usadas como contexto. Permanece bloqueado até documentação da licença, dos anotadores e dos materiais de origem; não entra em treino ou avaliação ainda.
- **DODF Public Health QA:** embora o cartão declare CC BY 4.0, a própria descrição identifica os pares de QA como sintéticos, gerados por Claude Haiku 4.5 a partir de publicações oficiais. Não contar como respostas humanas ou diálogo humano. Poderá ser considerado apenas como avaliação RAG separada após revisão da proveniência e da qualidade, nunca como SFT humano.
- **LARI:** o cartão descreve 464 trios contexto-pergunta-resposta gerados pelo modelo Sabiá-7B e posteriormente avaliados por 39 especialistas. A validação especializada não significa que as respostas foram originalmente escritas pelos especialistas; por isso, não usar como respostas humanas de SFT. Os textos-base vêm de um livro de PLN, cujos direitos e condições de reutilização também precisam ser resolvidos.

### Decisão sobre essas fontes

A licença CC BY de um pacote não prova automaticamente a licença dos textos de origem, e a revisão humana de uma resposta gerada por IA não a transforma em resposta humana. Quati e FaQuAD ficam limitados a avaliação/recuperação em potencial; ECQuAD permanece bloqueado por licença e direitos de origem não confirmados; DODF QA e LARI são excluídos da trilha de SFT humano por geração de respostas por modelo. Nenhum conteúdo desses conjuntos foi baixado, incorporado ao corpus, usado em treino ou utilizado para ajustar os 31 casos congelados.

## 8. Reavaliação da COERLL — candidata só para pré-treinamento linguístico

A página institucional COERLL registra Conversa Brasileira, de Orlando Kelm, como material CC-BY e descreve a coleção como 35 vídeos/transcrições de duas pessoas em cenários de role-play não roteirizados, com turnos, reformulações e clarificações. A página de ajuda confirma que os PDFs de cada aula incluem transcrição, tradução e comentários/notas. Os PDFs de amostra `cob_07.pdf` e `cob_32.pdf` exibem o crédito de 2013 e o selo CC BY nas páginas examinadas. Um catálogo externo de recursos educacionais identifica a edição de 2013 como CC BY 3.0; a página institucional do titular, porém, apresenta apenas o rótulo genérico CC-BY, então a versão exata ainda precisa de confirmação documental.

A auditoria visual também encontrou material de terceiros dentro de `cob_32.pdf`: letras extensas de músicas de Luiz Gonzaga, Tom Jobim e outros compositores, junto de notas que citam letras e obras musicais. Por isso, a coleção inteira não pode ser importada sem triagem. A primeira proposta exclui integralmente `Jam Session 1 (cob_32.pdf)` e `Jam Session 2 (cob_33.pdf)`; qualquer outro PDF com letra, citação ou terceiro não liberado também deverá ficar fora.

**Uso possível, ainda não aprovado:** texto monolingue de pré-treinamento, após auditar individualmente os 35 itens. O extrator deverá selecionar somente falas em português dentro das seções de diálogo; remover traduções inglesas, resumos, conteúdo didático, notas, comentários, imagens e conteúdo de terceiros; guardar attribution, source ID, versão, URL, páginas e SHA-256. As falas continuam sendo diálogos pessoa-pessoa de role-play: não podem ser convertidas em exemplos SFT `user`/`assistant`. Todas as permissões continuam false até confirmar licença/versão, revisar cada PDF e obter aprovação humana de direitos e conteúdo.

Fontes oficiais consultadas:
- COERLL, ficha do recurso e licença: https://coerll.utexas.edu/coerll/oer/conversa-brasileira/
- COERLL, página de licença CC-BY: https://coerll.utexas.edu/coerll/materials/license/cc-by/
- Site da coleção, descrição das 35 transcrições: https://cob.coerll.utexas.edu/brazilpod/cob/
- Ajuda, formato de PDFs e conteúdo bilingue: https://cob.coerll.utexas.edu/brazilpod/cob/instr/
- Amostras examinadas: `cob_07.pdf` e `cob_32.pdf` (os endereços estão registrados no catálogo de fontes).
- Guia OER da University of Ottawa, que identifica a edição de 2013 como CC BY 3.0: https://openlibrary-repo.ecampusontario.ca/xmlui/bitstream/handle/123456789/1643/OER-by-Discipline-Guide-University-of-Ottawa-Version-2.0-June-2022-1659475307.pdf?isAllowed=y&sequence=2

