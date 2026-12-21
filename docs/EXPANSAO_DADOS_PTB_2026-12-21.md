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
| Mozilla Common Voice Scripted Speech 27.0 — Português | Texto de frases curtas, como suplemento ao pré-treinamento | CC0-1.0 e release 27.0 publicado em 17/09/2026; a ficha informa 43.840 sentenças no corpus português e 86.209 clipes pt-BR. Não é diálogo nem texto longo. Acesso pelo Mozilla Data Collective; não re-hospedar nem compartilhar o dataset; nunca tentar identificar locutores. Pode entrar apenas por importador texto-only, com release/hash registrado, deduplicação e exclusão de IDs, áudio e metadados de locutores. Ainda não foi baixado nem incorporado. |
| C-ORAL-BRASIL II / TalkBank | Conversação espontânea | Excluído: as restrições registradas no catálogo de fontes do projeto não permitem uso comercial nem treinamento de LLM. |
| TalkEx PT-BR / Brazilian Customer Service Conversations | Diálogos | Excluídos: o catálogo do projeto identifica conteúdo sintético gerado por LLM; não atende ao requisito de fala humana real. |
| SAUDADE-SFT | Diálogo | Excluído: conteúdo sintético e variante pt-PT, não pt-BR humano. |
| ReDial PT-BR | Diálogo | Excluído: tradução automática, não diálogo originalmente produzido em pt-BR. |
| SemFence PT-BR Sentences | Frases para texto | Não importar o pacote agregado: as origens misturam frases Common Voice e conteúdo gerado por modelo; a licença agregada não libera cada origem individualmente. |
| Defined.ai Brazilian Portuguese Spontaneous Dialogue | Conversação espontânea / áudio | Não incorporado: a página descreve um dataset comercial/customizado, mas não publica licença aberta nem autorização de treino reutilizável. Seria necessário contrato e escopo de uso explícitos. |

### Common Voice: fronteira de uso

A ficha da release 27.0 confirma CC0-1.0, variante pt-BR e restrição contra identificação de locutores ou re-hospedagem. As regras da coleção de frases exigem texto CC0 e frases com menos de 15 palavras. Portanto, este material pode ajudar com ortografia, vocabulário frequente e distribuição de frases curtas, mas não ensina a estrutura de conversas longas nem substitui corpus literário. Só deve ser usado depois de obter o arquivo autorizado em ambiente de trabalho e fixar seu hash; não devemos inventar um SHA nem declarar que foi importado sem o arquivo.

Referências oficiais:
- [Common Voice 27.0 — Português no Mozilla Data Collective](https://mozilladatacollective.com/datasets/cmu5wui2w00e8nq07idithpm6)
- [Documentação de datasets Common Voice](https://common-voice.github.io/common-voice-docs/en/datasets/)
- [Regras para coletar sentenças](https://common-voice.github.io/common-voice-docs/en/contribute/guidelines/sentences/)
- [Licença dos datasets de idioma](https://common-voice.github.io/common-voice-docs/en/languages/dataset-request/)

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
