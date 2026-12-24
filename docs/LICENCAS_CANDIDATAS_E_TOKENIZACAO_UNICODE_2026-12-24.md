# BACH — candidatos de licença e cobertura de tokens Unicode

**Data da pesquisa:** 24/12/2026
**Estado:** melhorias de diagnóstico e testes; fontes continuam em quarentena. Nenhum peso, checkpoint ativo ou corpus de treino foi alterado.

## 1. Cobertura de tokens e símbolos

O tokenizador atual é Byte-BPE v2 em nível de bytes UTF-8: os 256 bytes-base permitem representar qualquer sequência de bytes, inclusive caracteres acentuados, emojis, símbolos matemáticos e alfabetos não latinos. Isso evita a necessidade de um token UNK para esses caracteres, mas não ensina o significado deles nem garante uma segmentação eficiente.

Esta alteração amplia a validação em três pontos:

- A paridade Python/JavaScript passa a cobrir NFC e NFD, marcas combinantes, emojis com modificadores e ZWJ, bandeiras, keycaps, moedas, operadores matemáticos, setas, pontuação tipográfica, código, JSON, HTML e outros alfabetos.
- Um teste separado verifica que BPE consegue aprender merges de palavras e sequências de símbolos frequentes em uma fixture sintética, preservando round-trip. Essa fixture existe somente nos testes; não é corpus de treinamento.
- A auditoria do holdout agora conta letras, marcas combinantes, números, pontuação, símbolos, separadores e controles/formatação Unicode. A contagem de peças por caractere é explicitamente descrita como medida isolada de fragmentação, não como segmentação de palavra nem compreensão semântica. Nenhum texto do holdout é incluído no relatório.

Os resultados não autorizam a troca do vocabulário do checkpoint atual. O baseline preservado continua separado do experimento BPE-2048/contexto 220. Um novo checkpoint exige corpus legalmente aprovado, treino separado e comparação independente; aumentar o número de tokens, por si só, não aumenta inteligência.

## 2. Novo candidato: Tatoeba (prioridade ao subconjunto CC0)

Downloads oficiais: https://tatoeba.org/en/downloads
Termos: https://tatoeba.org/en/terms_of_use
Índice dos exports: https://downloads.tatoeba.org/exports/

A exportação geral de frases textuais usa CC BY 2.0 France, mas a plataforma disponibiliza separadamente uma coleção de frases sob CC0 1.0 no arquivo sentences_CC0. A página oficial informa os campos ID, idioma, texto e data de modificação dessa coleção; o arquivo detalhado fornece autor/usuário e datas, enquanto sentences_base permite distinguir frases originais de traduções. A licença de áudio é separada e fica fora desta proposta.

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

## 5. Decisão preservada

- Tatoeba: candidato lexical sob CC BY 2.0 France, condicionado à licença e atribuição por sentença e prova de variante PT-BR.
- SciELO: candidato de texto científico sob CC BY 4.0 apenas nos artigos cujo próprio item confirme a licença.
- FutureBeeAI: opção comercial potencial de diálogos humanos; exige contrato específico e aprovação de orçamento, não é acesso aberto.
- OASST, Gutenberg e demais fontes continuam sujeitos aos seus gates individuais de autoria, direitos, diversidade, privacidade, hashes e revisão independente.
- Nenhum candidato foi aprovado neste commit. Nenhum corpus foi importado para treino, nenhum preflight foi dispensado e nenhum SFT/pré-treino foi iniciado.
