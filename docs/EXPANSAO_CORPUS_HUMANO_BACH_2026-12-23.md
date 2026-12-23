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

## 1. Novas obras literárias em quarentena

O importador `scripts/preparar_expansao_autores_bach.py` prepara cinco obras novas exclusivamente para revisão. A divisão abaixo é uma proposta de diversidade, não uma autorização nem uma divisão oficial de treinamento:

| Obra | Autor | Publicação original | Falecimento | Início do domínio público pela regra geral | Gênero proposto | Divisão proposta |
|---|---|---:|---:|---:|---|---|
| Cantos: Collecção de poesias (#74854) | Gonçalves Dias | 1860, 3ª edição | 1864 | 1935 | Poesia | Treino candidato, ainda em quarentena |
| Historias Brazileiras (#62525) | Visconde de Taunay | 1874 | 1899 | 1970 | Contos | Treino candidato, ainda em quarentena |
| A Escrava Isaura (#74475) | Bernardo Guimarães | 1875 | 1884 | 1955 | Romance | HOLD — folha de rosto traz reserva de direitos |
| O Atheneu (#68541) | Raul Pompéia | edição em conflito: 1888 vs. 2ª edição definitiva | 1895 | 1966 | Romance | HOLD — edição/direitos editoriais pendentes |
| A Pata da Gazella (#67831) | José de Alencar | 1870 | 1877 | 1948 | Romance | Validação candidata, autor inédito no treino |

A regra geral do art. 41 da Lei 9.610/1998 conta 70 anos a partir de 1º de janeiro do ano seguinte ao falecimento. O art. 42 determina tratamento próprio para coautoria indivisível. Os anos da tabela são uma triagem da obra original; não são, sozinhos, prova de que toda a edição digital possa ser usada.

### Evidência e ressalvas por obra

- **Cantos (#74854):** a folha de rosto e a bibliografia da ABL identificam a 3ª edição, Leipzig, F. A. Brockhaus, 1860. A questão bibliográfica foi conciliada na revisão consolidada; continua em quarentena para inspeção textual e de direitos de prefácios, imagens e terceiros.
- **Historias Brazileiras (#62525):** a Brasiliana USP registra B. L. Garnier, Rio de Janeiro, 1874; a bibliografia da ABL também lista a obra em 1874. O arquivo digital deve ser examinado para remover anúncios editoriais e material de catálogo que apareçam no corpo do eBook.
- **A Escrava Isaura (#74475):** apesar da edição de 1875, a folha de rosto contém reserva de direitos. Permanece em HOLD; não incluir em treino, validação, teste, RAG ou embeddings até resolver documentalmente o alcance dessa reserva.
- **O Atheneu (#68541):** o metadado do PG indica publicação original em 1888, mas a folha de rosto da cópia diz “2ª Edição definitiva”; a ABL cataloga edição revista/ilustrada de 1905. Permanece em HOLD até resolver edição exata e direitos editoriais/ilustrações.
- **A Pata da Gazella (#67831):** folha de rosto e bibliografia da ABL concordam com B. L. Garnier, 1870. Na proposta canônica #170, José de Alencar fica exclusivamente em validação candidata, preservando autoria ausente do treino.

### Divisão por autoria pretendida

A proposta canônica #170 acrescenta Júlia Lopes de Almeida, Gonçalves Dias e Visconde de Taunay ao treino junto das autorias-base Machado de Assis e Lima Barreto. José de Alencar fica exclusivamente em validação e Aluísio Azevedo em teste. Bernardo Guimarães e Raul Pompéia permanecem em HOLD. O resultado é uma proposta de avaliação por autorias inéditas, ainda não autorizada nem incorporada ao corpus.

A divisão ainda precisa ser recomposta no manifesto final de obras inteiras. A aprovação depende de: hash do arquivo limpo; confirmação da edição; revisão de conteúdo e direitos de terceiros; gênero verificado; ausência de duplicação; source commit fixado; registro individual no rights registry; e reexecução do auditor de diversidade e escala.

**Todas as permissões desses cinco candidatos permanecem false:** treinamento, uso comercial, distribuição de checkpoint e revisão jurídica. O importador só gera arquivos em `corpus_candidatos/expansao_autores_ptbr_20261223/`; não altera `corpus/`, não cria checkpoint e não treina.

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

## 5. Estado desta implementação

- Importador isolado criado para cinco novas obras, com hash, família, gênero, autor e divisão proposta.
- Testes adicionados para diversidade de autoria, gêneros, autoria inédita nos holdouts, duplicações e bloqueio de todas as permissões.
- Workflow manual criado; no modo `pull_request` ele apenas valida o código. No modo manual ele baixa para quarentena e publica um artefato de revisão, sem escrever no corpus ativo.
- O workflow de PR baixou cinco obras novas para quarentena e verificou hashes únicos: 1.707.415 caracteres em cinco arquivos; todas as permissões de treino, uso comercial e distribuição de checkpoint permanecem false.
- Nenhum texto foi promovido para o corpus ativo; nenhuma permissão foi marcada true.
- Nenhum SFT, benchmark de 31 casos, promoção ou publicação foi iniciado.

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
- Os cinco novos livros Gutenberg e os novos candidatos de diálogo permanecem em quarentena/revisão; nenhum texto foi promovido para treino.
- O gate de escala do checkpoint não passou.
- Não executar SFT até que o relatório real mostre holdouts externos suficientes, volume de respostas assistant, categorias, fontes e permissões aprovadas, e o checkpoint passe o gate de escala.
- Os 31 casos congelados permanecem fora de treino, RAG, geração de exemplos e ajuste de prompt; a avaliação final ainda não foi executada.
