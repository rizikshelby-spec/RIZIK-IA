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

## 2. Novo candidato: Tatoeba (texto, por sentença)

Fonte oficial: https://tatoeba.org/en/terms_of_use
Exportações: https://downloads.tatoeba.org/exports/

Os termos do Tatoeba indicam CC BY 2.0 France como licença padrão das frases textuais, com atribuição obrigatória. A licença é tratada por sentença e a própria plataforma alerta que nem todo conteúdo tem direitos verificados. As licenças de áudio são diferentes.

Uso proposto: candidato para cobertura lexical e texto linguístico, nunca como diálogo user/assistant. O código de idioma português (por) não separa português brasileiro de português europeu; não se deve inferir PT-BR só pelo idioma. A quantidade de frases efetivamente brasileiras, sua autoria original e as licenças individuais ainda não foram auditadas. Nenhum pacote foi baixado.

Gate: fixar exportação e SHA-256; conferir, registro a registro, ID, autor, idioma, texto e licença; manter atribuição; excluir áudio, itens sem autoria/licença, PII, conteúdo de terceiros sem origem comprovada e licenças NC/ND/SA sem análise específica; comprovar variante brasileira; revisar diversidade por autor. A entrada no catálogo está marcada como candidata, com todas as permissões em false.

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
