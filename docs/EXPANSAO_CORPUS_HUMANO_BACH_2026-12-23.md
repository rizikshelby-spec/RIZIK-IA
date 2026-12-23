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

O pacote OASST1 + OASST2, nas revisões imutáveis autorizadas em 21/12/2026, contém:

- 411 caminhos de conversa elegíveis;
- 1.038 mensagens elegíveis;
- 779 pares de preferência humana, mantidos separados do SFT;
- 329 conversas na partição externa de treino, 37 na validação e 45 no teste;
- no SFT interno anterior, 263 conversas de treino e 141.237 tokens supervisionados de respostas do assistant.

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

Uso proposto, se aprovado após inspeção: texto de conversação humana em uma trilha de pré-treinamento linguístico, preservando autor, instituição, fonte e atribuição. Não converter automaticamente os participantes A/B em mensagens `user`/`assistant`: são interações pessoa-pessoa e não ensinam, por si só, o comportamento de um assistente. A página lista PDFs com traduções, comentários e notas; examinar cada arquivo, confirmar o texto de licença e remover citações, letras de música e outros materiais de terceiros sem autorização compatível. A versão exata da licença e a permissão para o uso pretendido precisam ficar documentadas no manifesto.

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
- Nenhum texto novo foi ainda baixado por este PR.
- Nenhum SFT, benchmark de 31 casos, promoção ou publicação foi iniciado.
