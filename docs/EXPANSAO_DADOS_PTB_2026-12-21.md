# Expansão de dados PT-BR para a BACH — auditoria de 21/12/2026

## Decisão executiva

A ampliação foi dividida em duas trilhas que não podem compartilhar exemplos:

1. **Pré-treinamento linguístico:** textos longos, com proveniência e direitos compatíveis.
2. **SFT conversacional:** conversas humanas pt-BR com licença/consentimento explícitos, metadados de autoria/origem e separação por famílias.

O lote OASST autorizado continua sendo a fonte humana efetiva para SFT. Não existe, no repositório, uma nova coleção de diálogos humanos pt-BR aprovada que possa ser adicionada sem alterar as regras de direitos. Common Voice tem um subconjunto textual CC0 útil como suplemento linguístico, mas não é conversa e não substitui livros/textos longos. A nova auditoria bloqueia o SFT se as respostas estiverem concentradas ou repetidas.

**Nenhum dado em quarentena foi promovido. Nenhum checkpoint foi substituído. Nenhum treinamento foi iniciado por esta alteração.**

## OASST1/OASST2 — SFT humano autorizado

As revisões imutáveis já registradas são:

- OASST1: `fdf72ae0827c1cda404aff25b6603abec9e3399b`, arquivo pronto com SHA-256 registrado no catálogo.
- OASST2: `2816f8648c217d06f500f6033da32a8d643433c8`, arquivo pronto com SHA-256 registrado no catálogo.
- Licença declarada: Apache-2.0; o projeto registrou revisão interna e autorização específica em 21/12/2026 para estas duas revisões, não para versões futuras.

O importador exige pt-BR exato, revisão positiva, mensagem não excluída, não sintética, árvore pronta para exportação, moderação/PII e proveniência. O último pacote aprovado tem 411 caminhos e 1.038 mensagens elegíveis; a divisão externa documentada é 329 treino, 37 validação e 45 teste. Esses números não são aumentados por repetir janelas nem por misturar os mesmos diálogos no pré-treinamento.

O preparador foi alterado para escrever apenas o SFT e os holdouts. Ele não transforma mais as conversas OASST em documentos de pré-treinamento. Isso impede que a mesma fonte/árvore apareça nas duas trilhas. O validador preserva a divisão por pergunta, origem, autoria, tarefa e estrutura.

## Fontes adicionais verificadas

| Fonte | Uso potencial | Resultado desta auditoria |
|---|---|---|
| Mozilla Common Voice Scripted Speech 26.0 — Brazilian Portuguese | Frases curtas para suplementar pré-treinamento linguístico | CC0-1.0, pacote específico pt-BR no Mozilla Data Collective. A ficha informa 3.762 clipes train, 862 dev, 427 test e 5h57 de áudio. Não é diálogo livre nem corpus longo. O novo importador aceita apenas TSVs oficiais com hashes SHA-256, variant=pt-BR, up_votes>=1, down_votes=0, menos de 15 palavras, e remove duplicatas entre splits. Persiste somente as frases; áudio, client IDs, caminhos, IDs de sentença e metadados demográficos são descartados. train é o único split elegível para pré-treino; dev/test ficam isolados. O pacote ainda depende de ser baixado pelo usuário no Data Collective e ter seus três TSVs fornecidos; não foi incorporado. |
| C-ORAL-BRASIL II / TalkBank | Conversação espontânea | Excluído: as restrições registradas no catálogo de fontes do projeto não permitem uso comercial nem treinamento de LLM. |
| TalkEx PT-BR / Brazilian Customer Service Conversations | Diálogos | Excluídos: o catálogo do projeto identifica conteúdo sintético gerado por LLM; não atende ao requisito de fala humana real. |
| SAUDADE-SFT | Diálogo | Excluído: conteúdo sintético e variante pt-PT, não pt-BR humano. |
| ReDial PT-BR | Diálogo | Excluído: tradução automática, não diálogo originalmente produzido em pt-BR. |
| SemFence PT-BR Sentences | Frases para texto | Não importar o pacote agregado: as origens misturam frases Common Voice e conteúdo gerado por modelo; a licença agregada não libera cada origem individualmente. |
| Defined.ai Brazilian Portuguese Spontaneous Dialogue | Conversação espontânea / áudio | Não incorporado: a página descreve um dataset comercial/customizado, mas não publica licença aberta nem autorização de treino reutilizável. Seria necessário contrato e escopo de uso explícitos. |

### Common Voice 26.0: fronteira de uso

A ficha oficial da coleção brasileira registra CC0-1.0 e três partições (train/dev/test). A documentação do Common Voice orienta que datasets de idioma são disponibilizados no Mozilla Data Collective, sob CC0, e proíbe tentativas de identificar os participantes. A coleção é fala lida: serve para ortografia e padrões de frases curtas, não ensina turnos de conversa. O importador exige os três hashes e mantém dev/test fora do treino.

Referências oficiais:
- [Common Voice 26.0 — Brazilian Portuguese no Mozilla Data Collective](https://mozilladatacollective.com/datasets/cmruxo9ew00d3md07veethj6k)
- [Documentação de datasets Common Voice](https://common-voice.github.io/common-voice-docs/en/datasets/)
- [Regras de contribuição de sentenças](https://common-voice.github.io/common-voice-docs/en/contribute/guidelines/sentences/)

O pacote ainda não foi baixado porque a distribuição passa pelo Data Collective. Não há um SHA-256 legítimo até que os arquivos originais sejam recebidos e verificados. Os três TSVs precisam ser entregues pelo proprietário ou disponibilizados no ambiente de treinamento autorizado; não tentaremos contornar autenticação nem buscar cópias de terceiros.

## Dados mantidos em quarentena

As seguintes coleções não podem ser contadas como dados de treino aprovados:

- Obras Gutenberg adicionais: exigem revisão item a item de edição, tradução, epígrafes, prefácios, notas, ilustrações e contribuições de terceiros; os manifestos ainda têm permissões de treino/comercial/distribuição falsas.
- SciELO: a amostra de 12 artigos não liberou nenhum; divergências de licença/DOI/título e respostas 404 bloquearam os candidatos.
- Corpus Carolina: o cabeçalho possui licença agregada restritiva e as licenças variam por documento; a triagem atual não aprovou nenhum item para treino.
- Dataseek: a triagem automática e os metadados não provam direitos por documento nem ausência de PII; continua em quarentena.
- Conteúdo Open Government e outras fontes web: não entram apenas por estarem publicamente acessíveis. É necessário verificar a natureza oficial do texto, direitos, privacidade, edição e proveniência.

## Correção de diversidade no SFT

Foi adicionado `scripts/auditar_diversidade_sft.py`. O auditor:

- conta respostas de assistente e respostas distintas por categoria;
- calcula concentração da resposta exata dominante e da abertura de oito palavras;
- mede respostas curtas e diversidade de famílias de origem, autoria, tarefa e estrutura;
- grava hash do conjunto e relatório agregado, sem persistir o texto das respostas no relatório;
- não remove nem duplica registros;
- bloqueia o treinamento se faltar categoria, volume ou diversidade mínima.

Limiares padrão: pelo menos 5 categorias, 20 respostas e 20 respostas distintas por categoria, e concentração máxima de 25% para resposta idêntica ou abertura dominante. São limites operacionais anti-colapso, não uma medida semântica completa. Passar no auditor não aprova o modelo; ainda são obrigatórios benchmark não visto no treino, inspeção humana cega e validação técnica do hash ONNX.

O workflow SFT agora executa os testes e esse gate antes dos dois treinos pareados. O relatório é preservado mesmo quando o gate bloqueia. A próxima tentativa não deve repetir o mesmo SFT sem dados adicionais ou sem corrigir os bloqueios medidos.

## Escala do pré-treinamento e próximo insumo necessário

O estado verificado da BACH registra 1.080.113 tokens BPE no split de treino da base atual (2.215.296 parâmetros). A referência operacional de 20 tokens por parâmetro corresponde a 44.305.920 tokens; o corpus atual representa cerca de 2,44% dessa referência. É uma referência diagnóstica do pipeline, não uma lei universal nem garantia de qualidade.

O Common Voice é um suplemento curto, não uma solução de escala. Para fazer uma expansão material sem baixar o padrão de direitos, ainda precisamos de um corpus maior de textos pt-BR longos com autorização comercial/treino documentada (por exemplo, obras efetivamente revisadas e liberadas no manifesto Gutenberg) e, separadamente, um lote maior de conversas humanas com licença compatível, metadados de famílias completos e revisão de origem. O pipeline não irá converter fontes bloqueadas em aprovadas automaticamente.

## Estado dos modelos e promoção

A avaliação independente já disponível permanece conclusiva para os dois SFTs pareados:

- Controle EOS 1.0: 0/31 casos aprovados, 7/83 verificações, EOS 3/31.
- Peso EOS 4.0: 0/31 casos aprovados, 6/83 verificações, EOS 14/31.

A exportação ONNX pode ser numericamente equivalente e ainda assim gerar respostas ruins. Nenhum candidato atual deve ser selecionado ou integrado. `artifacts/bach-chat/status.json` permanece `published=false`, e `avaliacao/aprovacao.json` permanece `approved=false`. A promoção só será possível após um novo candidato passar o gate de diversidade, benchmark independente, revisão humana cega e validação do hash exato do ONNX.

## Atualização operacional — auditoria e ampliação de pré-treino

- A execução audit-only OASST 50906730541 terminou em sucesso. O auditor de respostas passou com 329 conversas de treino, 37 de validação e 45 de teste externos, sem cruzamento entre splits. Contagens de respostas no split train: ciência 28, matemática 25, jogos 20, tecnologia 30, programação 32 (31 respostas distintas), escrita 38 e diálogo geral 242; o mínimo operacional é 20 por categoria e a concentração de respostas idênticas/aberturas ficou dentro dos limites. A classificação usa somente a pergunta do usuário, nunca texto da resposta assistant.
- O lote conversacional OASST fixado continua com 411 caminhos e 1.038 mensagens elegíveis. OASST1/OASST2 nas revisões já aprovadas não têm mais variantes pt genéricas ou pt-PT para aproveitar: o censo encontrou 3.902 registros pt-BR entre 224.012 mensagens, e filtros de revisão, moderação, PII e árvore reduzem isso a 411 caminhos. Existem 779 pares human_rank, mas pertencem a uma trilha separada de preferência/DPO; não são diálogos adicionais e não devem ser duplicados ou transformados artificialmente em SFT.
- Fontes gratuitas adicionais de conversas humanas pt-BR com permissão comercial verificável não foram encontradas. C-ORAL-BRASIL II/TalkBank e CertasPalavras têm condições não comerciais/LLM incompatíveis; ReDial PT-BR é traduzido; Atos de Fala PT-BR e outras coleções analisadas são sintéticas ou misturam conteúdo gerado. Pares de preferência comerciais/contratados podem ser uma opção futura, mas não foram comprados.
- O pré-treinamento tem agora uma allowlist de 11 atos federais oficiais do Planalto (Constituição e leis gerais selecionadas), com origem individual e hashes no fluxo de importação. A Lei 9.610/1998, art. 8º, IV, é o fundamento registrado para atos oficiais; a lista bloqueia expressamente a Lei 11.340/2006. O workflow combina esses 11 atos com as 12 obras Gutenberg já aprovadas, em 19 documentos train, 2 validation e 2 test, e mede BPE sem treinar nem alterar checkpoints. A medição final do conjunto combinado ainda precisa ser confirmada pelo artefato do workflow; não declarar o novo orçamento ou um novo modelo treinado antes disso.
- Common Voice v26.0 é um suplemento pequeno (3.762 clipes train na ficha do pacote brasileiro) e só pode ser incorporado depois de receber os três TSVs oficiais e hashes. Não resolverá sozinho a escala do pré-treinamento.
- Nenhum novo SFT ou pré-treino foi iniciado por essas auditorias. Nenhum candidato foi promovido. A próxima execução de SFT só deve usar um novo checkpoint-base vindo do corpus combinado aprovado e depois de passar a avaliação-base; o benchmark independente e a revisão humana cega continuam obrigatórios.
