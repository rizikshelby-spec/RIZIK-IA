# BACH — candidatos de licença e cobertura de tokens Unicode

**Data da pesquisa:** 24/12/2026
**Estado:** melhorias de diagnóstico e testes; fontes continuam em quarentena. Nenhum peso, checkpoint ativo ou corpus de treino foi alterado.

## 1. Cobertura de tokens e símbolos

O tokenizador atual é Byte-BPE v2 em nível de bytes UTF-8: os 256 bytes-base permitem representar qualquer sequência de bytes, inclusive caracteres acentuados, emojis, símbolos matemáticos e alfabetos não latinos. Isso evita a necessidade de um token UNK para esses caracteres, mas não ensina o significado deles nem garante uma segmentação eficiente.

Esta alteração amplia a validação em três pontos:

- A paridade Python/JavaScript passa a cobrir NFC e NFD, marcas combinantes, emojis com modificadores e ZWJ, bandeiras, keycaps, moedas, operadores matemáticos, setas, pontuação tipográfica, código, JSON, HTML e outros alfabetos.
- Um teste separado verifica que BPE consegue aprender merges de palavras e sequências de símbolos frequentes em uma fixture sintética, preservando round-trip. Essa fixture existe somente nos testes; não é corpus de treinamento.
- A auditoria do holdout agora conta letras, marcas combinantes, números, pontuação, símbolos, separadores e controles/formatação Unicode. A contagem de peças por caractere é explicitamente descrita como medida isolada de fragmentação, não como segmentação de palavra nem compreensão semântica. Nenhum texto do holdout é incluído no relatório.

A decodificação foi endurecida adicionalmente: Python e JavaScript agora rejeitam IDs negativos, fracionários, booleanos e fora do vocabulário; a decodificação para no primeiro EOS; UTF-8 inválido ou incompleto gera erro em vez de ser substituído silenciosamente. O runtime de geração também usa decodificação UTF-8 estrita. A suíte inclui casos negativos e testes de paridade do comportamento entre as duas linguagens.

Os resultados não autorizam a troca do vocabulário do checkpoint atual. O baseline preservado continua separado do experimento BPE-2048/contexto 220. Um novo checkpoint exige corpus legalmente aprovado, treino separado e comparação independente; aumentar o número de tokens, por si só, não aumenta inteligência.

## 2. Novo candidato: Tatoeba (prioridade ao subconjunto CC0)

Downloads oficiais: https://tatoeba.org/en/downloads
Termos: https://tatoeba.org/en/terms_of_use
CC0 para contribuições originais: https://en.wiki.tatoeba.org/articles/show/cc0-contributions
Atribuição de dados textuais: https://en.wiki.tatoeba.org/articles/show/faq
Índice dos exports: https://downloads.tatoeba.org/exports/

A exportação geral de frases textuais usa CC BY 2.0 France, mas a plataforma disponibiliza separadamente uma coleção de frases sob CC0 1.0 no arquivo sentences_CC0. A regra oficial do Tatoeba limita o CC0 a frases originais criadas pelo próprio contribuinte; traduções e áudio não podem ser classificados como CC0. A coleção sentences_CC0 informa ID, idioma, texto e data de modificação; sentences_detailed fornece username e datas, enquanto sentences_base distingue frases originais de traduções. Como os exports auxiliares não são identificados como parte do subconjunto CC0, a BACH deve tratá-los sob o padrão CC BY 2.0 France e preservar atribuição ao Tatoeba e ao contribuinte. Não usar áudio.

A página de downloads inclui Portuguese entre os idiomas da coleção CC0, mas o código por não diferencia PT-BR de PT-PT ou outras variantes. A quantidade de frases originais de falantes brasileiros e a distribuição de autores não foram medidas; nenhum arquivo foi baixado.

Uso proposto: somente a coleção sentences_CC0, inicialmente filtrada para frases originais (base=0), idioma por, autor identificado e revisão humana de variante PT-BR. Juntar pelo sentence_id aos exports detalhados e de original/tradução; fixar snapshot/data/SHA-256 e preservar autor, ID, proveniência e licença. Excluir traduções, itens sem autor, PII, conteúdo de terceiros sem origem, frases de qualidade inadequada e qualquer áudio. Não usar como diálogo SFT user/assistant.

O export geral CC BY 2.0 France permanece fora desta primeira entrada: ele exigiria trilha separada de atribuição e revisão de cada registro. O candidato CC0 também permanece em quarentena; CC0 não elimina controles de privacidade, qualidade, proveniência, diversidade de autoria e variante linguística.
## 3. SciELO: CC BY 4.0 por artigo, não por portal

Declaração oficial: https://www.scielo.org/pt-br/sobre-o-scielo/declaracao-de-acesso-aberto/

A política SciELO usa CC BY como padrão para periódicos indexados a partir de 2015; periódicos anteriores podem manter licenças próprias. CC BY 4.0 permite reutilização comercial com atribuição, mas a declaração do portal não libera automaticamente cada artigo.

Exemplos de políticas de periódicos identificadas na pesquisa: Revista Brasileira de Gestão de Negócios, Revista de Administração Contemporânea, Memórias do Instituto Oswaldo Cruz, Revista NERA e Pesquisa Agropecuária Brasileira. Eles servem como pistas para selecionar artigos, não como aprovação em lote.

Gate: validar a licença exibida no artigo/PDF/XML específico, DOI/PID, autores, periódico, edição, data, atribuição e hash. Excluir artigos com CC BY-NC, ND, licença ausente ou materiais de terceiros sem liberação compatível. A licença do agregador ou do periódico não substitui os direitos de imagens, tabelas, escalas e anexos incorporados.

## 4. Aquisição comercial de diálogos humanos: FutureBeeAI

Texto conversacional: https://www.futurebeeai.com/dataset/text-dataset/portuguese-general-domain-conversation-text-dataset
Transcrições PT-BR: https://www.futurebeeai.com/dataset/speech-dataset/general-conversation-portuguese-brazil
Política de licença: https://www.futurebeeai.com/policies/ai-data-license-agreement

A página do conjunto textual descreve 15 mil ou mais conversas, 200 participantes e português de vários países lusófonos; não quantifica quantas conversas são efetivamente brasileiras. A política padrão da empresa permite treinamento/teste de modelos e desenvolvimento de produtos sob licença não exclusiva, intransferível e não sublicenciável; proíbe redistribuir o dataset. A política atribui ao comprador modelos/produtos derivados desde que o dataset não seja exposto, mas não substitui contrato específico sobre distribuição dos pesos/checkpoints.

A página separada de conversas faladas PT-BR descreve 50 horas, 70 falantes e transcrições humanas. O conjunto ainda precisa de amostra redigida, inventário, consentimento verificável, inspeção de privacidade e contrato que cubra explicitamente pré-treinamento/SFT textual de LLM, uso comercial, adaptação, retenção e distribuição de checkpoints BACH. Áudio exige autorização própria; a transcrição não deve ser presumida incluída só por existir licença de fala.

Nenhuma cotação, amostra, compra, contato ou download foi solicitado. A aprovação de orçamento permanece com o proprietário do projeto; as permissões de treino, uso comercial, revisão jurídica e checkpoint continuam false.

## 5. Candidatos complementares de texto e diversidade lexical

Estas fontes complementam a triagem acima; nenhuma foi importada nem aprovada.

| Fonte | Licença/origem declarada | Decisão conservadora |
|---|---|---|
| [Pessoana](https://huggingface.co/datasets/vreabernardo/pessoana) | 84 obras literárias em português, com ortografia anterior a 1990, atribuídas ao Projecto Adamastor; CC BY-SA 4.0. As obras subjacentes são descritas como domínio público. | Candidato em quarentena. Não representa necessariamente PT-BR contemporâneo. Exige revisão de atribuição e compatibilidade ShareAlike com pesos/checkpoints, além de obra, edição, tradução e materiais editoriais por item. |
| [Dataseek PT-BR Legal & Government](https://huggingface.co/datasets/dataseek/ptbr-gov-legal) | 935.685 registros e cerca de 5,96 bilhões de caracteres; agregado de `eduagarcia/LegalPT_dedup` e `kaggle/brazilian-legal-proceedings`. O cartão aponta CC0 para atos oficiais, mas a parte LegalPT inclui material CC BY-SA quando aplicável. | Não aprovar o agregado. Separar as origens `legalpt:` e `kaggle:`; confirmar texto oficial, upstream, licença por registro e PII/processos. A trilha da PR #184 deve ser concluída sem duplicar ingestão. |
| [Dataseek PT-BR Academic](https://huggingface.co/datasets/dataseek/ptbr-academic) | 1.862.793 registros agregando CAPES, SciELO e livros SciELO; mistura CC BY 4.0, CC BY-SA e condições acadêmicas. | Não usar o agregado inteiro. Filtrar por origem e licença do documento específico, verificar figuras/citações e PII. O cartão informa que não há limpeza abrangente de dados pessoais. |
| [SemFence PT-BR Sentences](https://huggingface.co/datasets/semfence/ptbr-sentences) | 10.675 frases; conjunto publicado sob CC BY 4.0 com origem/licença/URL por linha: 4.200 Common Voice (CC0 na origem), 5.355 geradas por Qwen3-8B e 1.120 templates. | Não classificar como diálogo humano. Avaliar separadamente apenas a fatia Common Voice após fixar release e proveniência; frases geradas por LLM não cumprem a meta de diálogos humanos. A coleção não inclui dígitos ou símbolos no texto; números são escritos por extenso. |

Os valores de tamanho são alegações nos cartões dos publicadores, não uma auditoria local dos arquivos. Antes de uso, fixar snapshot/commit, baixar apenas em ambiente controlado, calcular SHA-256, confirmar a licença upstream por documento, filtrar privacidade e registrar a autorização do uso pretendido.

## 6. Fornecedores adicionais de diálogo espontâneo PT-BR

| Fornecedor | Oferta pública descrita | Condições que faltam |
|---|---|---|
| [Spirelight](https://www.spirelight.ai/datasets/portuguese-brazil) | Conversas espontâneas entre duas pessoas, gravadas sob encomenda; a página informa consentimento comercial assinado por participante, transcrição humana quando contratada e preço inicial de US$ 65/hora. | Não está em estoque. Exigir contrato específico para transcrições usadas em pré-treino/SFT de LLM textual, uso comercial, adaptação, retenção e distribuição de checkpoints. |
| [Nexdata](https://www.nexdata.ai/datasets/speechrecog/1209) | Página descreve 127 horas de fala em português brasileiro, 142 falantes, diálogos guiados por tópicos e transcrições. | Oferta comercial; a página não substitui contrato. Conferir escopo dos direitos das transcrições, LLM textual, uso comercial, distribuição de pesos, consentimento e privacidade. |

Nenhum fornecedor foi contatado, nenhuma amostra foi solicitada e nenhuma compra/reserva foi feita. O acesso comercial depende de aprovação do proprietário e contrato revisado.

## 7. Decisão preservada

- Tatoeba: priorizar somente a exportação sentences_CC0, após revisão de autoria, origem, privacidade, diversidade e prova da variante PT-BR; a exportação geral CC BY 2.0 France permanece em trilha separada.
- SciELO: candidato de texto científico sob CC BY 4.0 apenas nos artigos cujo próprio item confirme a licença.
- Pessoana, Dataseek e SemFence: candidatos de texto com restrições e mistura de origem; não importar em bloco.
- Spirelight e Nexdata: fornecedores de conversa humana, sujeitos a contrato e autorização de aquisição.
- FutureBeeAI: opção comercial potencial de diálogos humanos; exige contrato específico e aprovação de orçamento, não é acesso aberto.
- OASST, Gutenberg e demais fontes continuam sujeitos aos seus gates individuais de autoria, direitos, diversidade, privacidade, hashes e revisão independente.
- Nenhum candidato foi aprovado neste commit. Nenhum corpus foi importado para treino, nenhum preflight foi dispensado e nenhum SFT/pré-treino foi iniciado.

## 8. Novos candidatos de licença para vocabulário e símbolos

Estas fontes foram pesquisadas em 24/12/2026 e adicionadas somente como candidatas. Nenhum dump, arquivo CLDR ou corpus foi baixado ou importado.

### Wikidata — dados estruturados e lexemas (CC0-1.0)

Documentação de downloads: https://www.wikidata.org/wiki/Wikidata:Database_download/pt-br  
Acesso aos dados: https://www.wikidata.org/wiki/Wikidata:Data_access/pt-br  
Dumps oficiais: https://dumps.wikimedia.org/wikidatawiki/entities/

A documentação oficial declara que os dados estruturados dos namespaces `main`, `Property`, `Lexeme` e `EntitySchema` são CC0-1.0 e podem ser usados comercialmente. Os dumps RDF do namespace Lexeme são publicados separadamente com o sufixo `lexemes`; os dumps JSON completos são atualizados semanalmente. Textos em outros namespaces e mídia não herdam automaticamente essa autorização.

**Uso potencial:** lemas, formas flexionadas, classes gramaticais, sentidos, aliases e relações estruturadas para ampliar cobertura lexical e associações semânticas. Não é diálogo humano nem material de SFT.

**Gate:** fixar snapshot e SHA-256; limitar a ingestão aos namespaces explicitamente cobertos; preservar IDs e relações; revisar PII, ambiguidade e qualidade; filtrar `pt` sem presumir variante brasileira. O código `pt` não prova PT-BR. As permissões da BACH continuam false até revisão por item e aprovação formal.

Fontes oficiais consultadas:
- https://www.wikidata.org/wiki/Wikidata:Database_download/pt-br
- https://www.wikidata.org/wiki/Wikidata:Data_access/pt-br

### Unicode CLDR 49.1 — convenções de português e símbolos (Unicode-3.0)

Versão estável 49.1, publicada em 22/10/2026: https://cldr.unicode.org/downloads/cldr-49  
Dados no repositório oficial: https://github.com/unicode-org/cldr/tree/release-49-1/common  
Licença: https://github.com/unicode-org/cldr/blob/main/LICENSE

A licença Unicode V3 permite uso, cópia, modificação, publicação, distribuição e venda dos Data Files e Software, desde que o aviso de copyright/permissão acompanhe as cópias ou a documentação associada. O mesmo repositório contém uma seção de termos adicionais para a especificação UTS #35; essa especificação não está incluída nesta candidatura.

**Uso potencial:** nomes localizados, moedas e seus símbolos, formatos numéricos, unidades, calendários, datas, horários e padrões regionais. O arquivo `common/main/pt_BR.xml` define a identidade pt-BR, mas herda a maior parte do conteúdo de `common/main/pt.xml`; é preciso resolver herança LDML e selecionar somente dados suplementares necessários.

**Gate:** fixar a tag `release-49-1), allowlist de XML, caminhos e SHA-256 por arquivo; preservar o aviso Unicode-3.0; excluir UTS #35, ferramentas e dependências de licença separada. CLDR é referência de localização e símbolos, não um corpus narrativo volumoso, diálogo humano ou prova de raciocínio matemático. As permissões BACH permanecem false até revisão formal.

Fonte oficial de licença:
- https://github.com/unicode-org/cldr/blob/main/LICENSE

### Decisão

- Wikidata: prioridade para avaliar lexemas e relações CC0, com revisão da variante PT-BR e privacidade.
- CLDR 49.1: prioridade para símbolos, moedas, números, unidades e convenções pt-BR, com allowlist de arquivos e aviso de licença.
- Nenhuma dessas fontes foi importada, contada no volume de treino, usada para RAG/embeddings ou aplicada ao tokenizador ativo.
- A inclusão no catálogo não concede autorização de treinamento, uso comercial ou distribuição de checkpoint.

## Tatoeba CC0 — exigência de frase original e atribuição de metadados (25/12/2026)

A documentação oficial do Tatoeba limita CC0 às frases originais criadas pelo próprio colaborador. Traduções não podem ser marcadas CC0. O filtro da BACH exige, portanto, presença em sentences_CC0 e correspondência sentences_base=0.

A correção de direitos integrada à main distingue as licenças: o texto da sentença no export dedicado sentences_CC0 pode ser CC0-1.0 quando original; os exports auxiliares sentences_detailed e sentences_base permanecem CC-BY-2.0-France, salvo prova item-específica em contrário. O uso desses metadados exige atribuição ao Tatoeba e ao contribuidor.

### Importador e controles

Foi acrescentado scripts/importar_tatoeba_cc0.py e sua suíte scripts/testar_importar_tatoeba_cc0.py. O workflow .github/workflows/auditar-tatoeba-cc0.yml é manual e produz somente artefato temporário de revisão. O artefato contém somente o relatório agregado, hashes e README; o arquivo com sentenças individuais nunca é anexado.

O importador:
1. Baixa somente os três exports oficiais de texto; não baixa áudio nem o export geral CC-BY.
2. Confere SHA-256, tamanho e Last-Modified dos três arquivos; bloqueia snapshots com diferença temporal superior a 48 horas.
3. Conserva somente sentenças portuguesas no export CC0, com base=0, autor existente e igualdade exata do texto no arquivo detalhado.
4. Exclui traduções, origem desconhecida, falta de autor, divergência entre exports, PII óbvia, controles e duplicatas normalizadas.
5. Pseudonimiza autores e mede concentração; não exporta usernames nem datas dos exports auxiliares.
6. Marca atribuição dos metadados como pendente e falsa. Por isso, o artefato não é elegível para redistribuição nem treinamento até que a atribuição CC-BY dos metadados seja resolvida com privacidade.
7. Mantém variante regional, privacidade, revisão legal, permissões comerciais, treinamento e checkpoint bloqueados. Frases isoladas nunca viram diálogos SFT.

O código por identifica português, mas não diferencia PT-BR de PT-PT. Nenhuma frase pode ser contada como PT-BR antes de revisão humana. Nenhum split é atribuído automaticamente.

**Estado em 25/12/2026:** o código e os testes estão em branch de revisão sincronizado com a main 5b0465100002fc812f6520956052d50922193810. Nenhum export foi baixado, nenhuma frase foi importada e todas as permissões de treino, uso comercial, revisão jurídica e checkpoint continuam false. Nenhum pré-treino/SFT foi iniciado; pesos e os 31 casos congelados permanecem inalterados.

Fontes oficiais:
- https://tatoeba.org/en/downloads
- https://tatoeba.org/en/terms_of_use
- https://en.wiki.tatoeba.org/articles/show/cc0-contributions
- https://en.wiki.tatoeba.org/articles/show/faq
- https://downloads.tatoeba.org/exports/
