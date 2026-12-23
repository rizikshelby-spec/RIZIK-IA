# Plano de expansão do corpus da BACH — 23/12/2026

## Escopo

Esta frente reúne os importadores em quarentena de Pirá 2.0 e Common Voice 26.0 PT-BR. Ela também referencia as frentes dedicadas de diversidade literária e coleta humana, sem duplicar listas ou importar o mesmo material duas vezes.

- PR #155: intake de conversas humanas originais e preparação de obras de autores adicionais.
- PR #156: revisão documental de obras Gutenberg.
- PR #170: proposta canônica única de autoria/splits que reconcilia as propostas anteriores de obras; continua draft, não mesclada, e não concede permissões.
- PR #157: importadores e testes de Pirá e Common Voice, ambos em quarentena.

## Estado numérico atualizado

### SFT humano — reauditoria 23/12/2026

O arquivo OASST1/OASST2 recebido e fixado contém 411 conversas/caminhos. Com a semente atual `20261223` e separação por pergunta normalizada e famílias, o split externo é 333/39/39; a divisão interna do treino externo é 266/33/34. O conjunto interno de treino tem **152.176 tokens-alvo assistant**.

A versão anterior deste plano usava a semente `20261221` e números 329/37/45 e 263/31/35. Esses números são históricos e foram substituídos pela reprodução atual. Não misturar resultados de sementes diferentes.

Metas mínimas no split interno:
- 500 conversas de treino: faltam 234;
- 500.000 tokens assistant: faltam 347.824;
- pelo menos cinco categorias: 7 observadas;
- pelo menos duas fontes autorizadas: 2 observadas;
- pelo menos 25 conversas nos holdouts externos: 39 validação e 39 teste;
- holdouts internos: 33 validação e 34 teste;
- zero colisões exatas com os 31 prompts congelados.

O conjunto OASST é uma base já existente, não uma nova coleta. Nenhuma conversa humana original nova foi recebida ou aprovada nesta etapa. Os 779 pares de preferência humana continuam em arquivo separado e não contam como conversas SFT adicionais.

### Pré-treino — escala e diversidade

A auditoria atual examinou 37 documentos: 23 documentos do corpus-base combinado e 14 textos Gutenberg candidatos. Não encontrou duplicatas integrais nem sobreposições exatas nos limiares de parágrafo >=120 caracteres e linha/sentença >=60 caracteres nos cruzamentos verificados. Essa verificação não prova ausência de paráfrase ou vazamento semântico.

Com o tokenizer preservado:
- corpus combinado de treino: 1.862.704 tokens;
- quatro novas obras candidatas: 536.354 tokens;
- projeção conjunta: 2.399.058 tokens;
- modelo-base: 2.215.296 parâmetros;
- razão diagnóstica: 1,083 token/parâmetro;
- referência operacional interna: 20 tokens/parâmetro (44.305.920 tokens);
- déficit diagnóstico: 41.906.862 tokens.

A medição é comparativa e não substitui a medição final com tokenizer treinado no corpus aprovado. Machado de Assis representa 60,58% dos caracteres literários e 58,79% dos tokens medidos no treino projetado, acima do limite interno de 50%. Portanto, diversidade e escala continuam bloqueadas.

A projeção de quatro novas obras acrescenta 1.552.077 caracteres limpos. Isso não significa que elas tenham sido liberadas: todas permanecem com permissões de treinamento, uso comercial, distribuição de checkpoint e revisão jurídica false.

## Proposta canônica de autoria/splits

A PR #170 consolida uma única proposta de partição por obra/autoria:
- treino candidato: *A Falência* (Júlia Lopes de Almeida), *Cantos* (Gonçalves Dias), *A Intrusa* (Júlia Lopes de Almeida) e *Historias Brazileiras* (Visconde de Taunay);
- validação candidata: *A Pata da Gazella* (José de Alencar);
- teste candidato: *O Cortiço* (Aluísio Azevedo);
- oito obras em HOLD por questões de edição, proveniência, autoria, ilustrações ou direitos.

A proposta não aprova direitos, não ativa arquivos e não autoriza pré-treino. O validador de splits e seus testes passaram nos dois workflows da PR #170 (runs 51277745196 e 51277745212). A PR segue draft/open e aguarda revisão; o status da CI não substitui aprovação humana.

## Common Voice 26.0 PT-BR — somente suplemento linguístico

O Mozilla Data Collective lista a release candidata Scripted Speech 26.0 PT-BR sob CC0-1.0, com 5.051 sentenças validadas na distribuição informada pelo catálogo. Trata-se de sentenças lidas, não de conversas multi-turn; não contam para o gate de SFT.

O importador:
- lê apenas os TSVs oficiais train/dev/test;
- exporta somente sentence_id e sentence;
- não extrai áudio nem guarda metadados de locutor;
- aplica filtros automáticos de PII e duplicação entre partições;
- exige checksum SHA-256 esperado fornecido pelo editor antes de processar.

**Bloqueio de recebimento:** o arquivo oficial do MDC e o checksum SHA-256 publicado pelo fornecedor ainda não foram recebidos. O usuário deve baixar o arquivo pela conta autenticada e fornecer o arquivo e o hash oficial; não compartilhar credenciais ou API keys. Sem esses bytes e o checksum não haverá importação nem auditoria real deste pacote.

A release 28.0 anunciada em 15/12/2026 não é presumida como pacote PT-BR disponível no MDC. Não substituir a release 26.0 por arquivo de espelho ou versão não verificada.

## Pirá 2.0 — QA humana, não SFT conversacional

O importador está fixado na revisão `756f73c8a52e2b0fbdc8f42569e1e8c6f3865a49`. Ele usa apenas perguntas originais e respostas humanas validadas, exige os indicadores de qualidade e não exporta abstracts, traduções, paráfrases ou textos de apoio.

O pacote declara CC BY 4.0, mas a metodologia usa abstracts Scopus e excertos de relatórios ONU; o README também menciona acesso Scopus orientado à pesquisa não comercial. Não existe confirmação suficiente de que a licença geral cubra individualmente os campos Q&A, sua proveniência e uso comercial com distribuição de checkpoints. Autoria individual estável também não é fornecida pelo schema.

**Decisão:** quarentena, sem permissão de treinamento. Mesmo após eventual autorização, QA de leitura não deve ser contado automaticamente como conversa multi-turn ou supervisionamento assistant.

## Direitos literários e SciELO

- SciELO: dois dos seis artigos foram bloqueados porque a página oficial indica CC BY-NC 4.0; quatro são candidatos CC BY 4.0, mas aguardam revisão humana integral de figuras/tabelas/citações e dados pessoais. Aprovados: zero.
- Gutenberg: os candidatos permanecem em revisão item a item. Edição exata, prefácios, notas, imagens, OCR, materiais editoriais e terceiros precisam ser separados e revisados. *O Atheneu* e outros casos não resolvidos permanecem em HOLD.
- Nenhuma licença geral de coleção substitui a revisão da edição e do conteúdo efetivamente recebido.

## Aumento de diálogos humanos originais

A coleta por intake da PR #155 continua sendo o caminho para ampliar SFT. Cada diálogo exige consentimento individual verificável que cubra treinamento generativo, uso comercial e distribuição de checkpoints; revisão independente, privacidade, anonimização, hash do original e versão tratada e split por famílias. Conversas sintéticas, traduções, conteúdo de IA e diálogos extraídos de redes sociais não são aceitos.

Não foram criados diálogos artificiais nem recebidas novas conversas humanas nesta etapa. Fontes com licença NC, ND, acesso restrito ou proibição de incorporar dados em LLM comercial continuam excluídas. A fonte comercial SpeechDataAI permanece apenas candidata contratual, sem contrato analisado ou importação.

## Ordem operacional

1. Receber os arquivos oficiais e hashes que dependem de aquisição autenticada.
2. Concluir revisão humana independente de direitos e conteúdo por obra/artigo/edição.
3. Adquirir novos textos de autores diversos somente depois de a proveniência e os direitos serem documentados.
4. Aumentar conversas humanas originais e consentidas; reprocessar famílias e splits sem contar Common Voice ou Pirá como diálogos.
5. Corrigir a concentração autoral e atingir a escala de pré-treino antes de criar um novo checkpoint-base.
6. Recalcular hashes, tokenizer, diversidade, duplicatas e holdouts sobre os arquivos finais.
7. Executar o preflight real somente quando os insumos e o novo checkpoint-base estiverem aprovados. Qualquer falha mantém SFT bloqueado.
8. Treinar em novo diretório/checkpoint somente após aprovação explícita; preservar artefatos anteriores.
9. Avaliar generalização em holdouts independentes e, por último, executar os 31 casos congelados exclusivamente como avaliação.

## Estado verificável nesta revisão

- PR #170: dois workflows verdes; manifesto canônico em quarentena, ainda draft.
- PR #157: workflows de validação da BACH, Generative Core e teste de fine-tuning verdes nos runs 51274604069, 51274604046 e 51274604078; isso valida o código dos importadores, não os dados ou seus direitos.
- PRs #164 e #165: as validações gerais falharam em execuções antigas pela ausência de `compareFractions` no snapshot de main utilizado naquelas execuções; a correção está em main e a CI atual da PR #170 está verde. Essas falhas antigas não são evidência de falha nos documentos de direitos.
- OASST: reauditoria atual 411/333/39/39, treino interno 266 e 152.176 tokens assistant; preflight bloqueado.
- Common Voice: arquivo e checksum oficial ainda não recebidos.
- Pirá, SciELO e Gutenberg candidato: permissões false e quarentena.
- SFT e pré-treino com dados candidatos: não iniciados.
- Checkpoints históricos: preservados.
- `published=false`; aprovação permanece false.

CI verde não significa que os dados foram adquiridos, que os direitos foram autorizados ou que o modelo foi aprovado.


## Atualização de oportunidade: Common Voice Spontaneous Speech v6.0

A Mozilla anunciou em **15/12/2026** a release Spontaneous Speech v6.0 e informou que **Brazilian Portuguese (pt-BR) abriu para contribuições** nesta modalidade. O comunicado agregado da release informa 89 línguas, 91.469 gravações e 304 horas com transcrição validada; esses totais são globais e não devem ser atribuídos ao pt-BR. O comunicado não comprova, por si só, que já exista um pacote pt-BR disponível para download.

Na consulta atual ao catálogo do Mozilla Data Collective, não foi confirmada uma ficha de dataset Spontaneous Speech v6.0 com locale `pt-BR`. Portanto:
- tratar pt-BR Spontaneous Speech como oportunidade futura/em construção, não como arquivo recebido;
- não inventar tamanho, contagens, IDs, hash ou número de horas para pt-BR;
- monitorar a publicação de uma ficha e de um arquivo oficial com locale pt-BR antes de criar um importador ou workflow de ingestão;
- se publicado, usar somente transcrições efetivamente validadas, descartar áudio e metadados de locutor, preservar as partições por falante e verificar a licença e restrições na ficha exata;
- respeitar a proibição de tentar identificar falantes e a regra oficial de não re-hospedar/recompartilhar os arquivos;
- não contar os segmentos como diálogo user/assistant ou como conversas SFT: são respostas espontâneas para uma tarefa de ASR. No máximo poderão ser avaliados, após aprovação, como suplemento textual de linguagem falada para pré-treino.

Fontes oficiais:
- Anúncio da release, 15/12/2026: https://discourse.mozilla.org/t/common-voice-scripted-speech-v28-0-and-spontaneous-speech-v6-0-released/150781
- Detalhes globais da release v6.0: https://community.mozilladatacollective.com/common-voice-v28/
- Acesso por Mozilla Data Collective, licença CC0 para datasets de idioma e restrição de identificação de falantes: https://common-voice.github.io/common-voice-docs/en/datasets/
- Busca do catálogo MDC: https://mozilladatacollective.com/datasets?q=Common+Voice+Spontaneous+Speech

**Decisão:** manter o pipeline de Common Voice 26.0 Scripted Speech em quarentena aguardando o arquivo e checksum oficiais; registrar Spontaneous Speech v6.0 pt-BR como oportunidade para uma revisão futura, sem ingestão ou contagem para SFT nesta etapa.


## COERLL — candidato conversacional adicional em quarentena

A PR #155 identificou três recursos do COERLL/University of Texas: **Conversa Brasileira**, **Língua da Gente** e **Portuguese Communication Exercises**. O catálogo institucional classifica os materiais como CC-BY e atribui a autoria/coordenação a Orlando Kelm; as coleções incluem diálogos cotidianos, transcrições, traduções e análise pedagógica. Isso é uma triagem favorável inicial, não autorização automática de todos os elementos incorporados.

Uma amostra específica de *Conversa Brasileira*, o PDF `cob_35.pdf` (“Studio 2: Behind The Scenes — Eu também acho”), foi inspecionada. O PDF mistura turnos em português, traduções em inglês, explicações linguísticas e uma letra de música de terceiro nas notas de uso. Há indicação CC BY no exemplar, mas o conteúdo de terceiros não fica liberado por essa indicação.

Regras para uma eventual aquisição:
- obter os arquivos oficiais exatos de cada transcrição, URL, versão e SHA-256; os bytes locais e hashes ainda não foram recebidos;
- filtrar separadamente português falado, traduções, notas, comentários, legendas e material de terceiros;
- retirar letras, citações extensas e qualquer segmento sem titularidade/licença própria compatível; rejeitar uma lição inteira se a separação segura não for possível;
- revisar amostras e cada arquivo final por humanos, incluindo PII, qualidade de PT-BR, atribuição e proveniência;
- preservar obra/episódio e autoria como famílias de split, sem espalhar a mesma pessoa ou série entre treino e holdouts;
- classificar fala pessoa-pessoa apenas como possível texto linguístico de pré-treino; nunca mapear automaticamente os participantes para os papéis user/assistant e nunca contar como conversa SFT.

A página oficial da série *Língua da Gente* descreve pequenos diálogos cotidianos, transcrições e tradução linha a linha; o catálogo COERLL indica CC-BY. Ainda assim, cada episódio/transcrição exige a mesma revisão individual. Portuguese Communication Exercises mistura falantes brasileiros e portugueses; somente trechos com origem brasileira identificável poderão ser considerados para pt-BR.

**Estado:** nenhuma transcrição COERLL foi baixada ou adicionada ao corpus. Nenhum hash de arquivo local foi calculado. A fonte fica candidata em quarentena, não é contada como diálogo SFT e não altera permissões nem split.

Fontes institucionais:
- Conversa Brasileira: https://coerll.utexas.edu/coerll/oer/conversa-brasileira/
- PDF da amostra inspecionada: https://cob.coerll.utexas.edu/brazilpod/cob/wp-content/uploads/cob_35.pdf
- Língua da Gente: https://coerll.utexas.edu/coerll/oer/lingua-da-gente/
- Portuguese Communication Exercises: https://coerll.utexas.edu/coerll/materials/language/portuguese/
