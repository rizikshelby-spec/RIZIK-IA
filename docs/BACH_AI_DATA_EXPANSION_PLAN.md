# Plano de expansão de dados da BACH AI

## Objetivo

Expandir o conhecimento e a competência linguística da BACH sem misturar fontes, violar licenças, contaminar avaliação ou introduzir respostas geradas por modelos externos.

O catálogo operacional fica em `corpus/fontes-candidatas.json`. A presença de uma fonte nesse arquivo significa apenas que ela merece investigação. Não é autorização para baixar, indexar ou treinar.

## Fontes candidatas prioritárias

| Fonte | Melhor uso inicial | Condição |
|---|---|---|
| Mozilla Common Voice PT-BR | Texto CC0 curto para variedade lexical e ortográfica | Baixar apenas release identificada; usar somente texto; excluir áudio e metadados demográficos |
| SciELO | Conhecimento científico em português | Revisar licença de cada artigo e material de terceiros; preferir CC BY 4.0 |
| eduCAPES | Conteúdo didático | Revisar cada item; excluir licenças NC |
| Corpus Carolina | Português brasileiro contemporâneo e tipologia | Filtrar licença por documento; não tratar o corpus como uniformemente CC BY |
| Biblioteca Nacional Digital | Literatura, história, periódicos e fontes primárias | Domínio público brasileiro ou autorização por item; revisar edição e tradução |
| LexML | RAG jurídico e legislação | Fonte oficial, versão, vigência e licença por coleção; preferir RAG |
| Dados.gov.br | Estatística, economia, geografia, meio ambiente e serviços | Revisar licença, documentação, privacidade e formato de cada dataset |
| GAIA-EDU | RAG educacional | Revisar conteúdo, autoria, data e licença CC BY declarada |
| Jabuticaba | Possível pré-treino em português | Acesso gated; CC BY-SA 4.0 declarada; revisar proveniência e obrigações antes de qualquer uso |
| GitHub com licença permissiva | RAG e exemplos de programação | Licença por repositório e arquivo; guardar commit, caminho, SPDX e hash |

## Fontes que não entram no pipeline atual

- Aroeira: CC BY-NC 4.0, incompatível com a política comercial atual.
- CORAA: CC BY-NC-ND 4.0 e orientado a áudio; não integrar outro sistema de transcrição.
- SemFence PT-BR Sentences completo: mistura texto CC0 de Common Voice e sentenças atribuídas a modelo externo; não importar o pacote inteiro.
- VeraCruz PT-BR: herda licenças de mC4/OSCAR e exige revisão de direitos e dados pessoais por origem.

## Separação de finalidade

### 1. Pré-treinamento

Textos longos e diversos para aprender português, gramática, estilo e conhecimento linguístico. Requer licença compatível com o uso pretendido, proveniência por documento, deduplicação, diversidade e divisão por família de origem/autoria antes do split.

### 2. RAG

Documentos de referência para consulta e citação. É o caminho preferido para legislação, estatísticas, documentação técnica e conteúdo que muda. Guardar URL canônica, autor/órgão, data de publicação, versão, data de coleta, licença, hash e status de vigência. Atualizar ou retirar documentos sem retreinar o modelo.

### 3. SFT

Somente diálogos originais escritos ou revisados por humanos, com autorização de todos os autores. Não usar conversas sintéticas geradas por outros modelos nem restaurar a autorização da fonte histórica bloqueada. O corpus conversacional atual permanece bloqueado.

### 4. Avaliação independente

Perguntas, tarefas e gabaritos escritos por humanos e mantidos fora do treino. Não usar respostas do modelo candidato como gabarito. Criar casos difíceis, diálogos longos, tarefas de matemática, programação, raciocínio, factualidade e uso de ferramentas.

### 5. Código

Começar por RAG de código com repositórios MIT, BSD ou Apache-2.0 e metadados por arquivo. Remover credenciais, segredos e dados pessoais. Treino de código só depois de auditoria da licença e de testes executáveis.

## Regras de aceitação

1. Acesso gratuito não significa licença de treinamento.
2. Dado público não significa ausência de direitos autorais.
3. A licença de um portal, cabeçalho ou agregador não substitui a licença do documento.
4. Licenças NC são rejeitadas pela política comercial atual.
5. Licenças SA permanecem bloqueadas até análise das obrigações e compatibilidade.
6. Conteúdo gerado por modelo externo é excluído do corpus.
7. Dados pessoais e sensíveis são removidos; não usar áudio/biometria nem dados demográficos para este plano.
8. Cada arquivo precisa de autor, título, URL, licença, data, permissão, revisão, hash e source_id.
9. Documentos duplicados ou quase duplicados devem ser agrupados por família antes da separação treino/validação/teste.
10. Nenhuma fonte candidata entra em treinamento até revisão documental e atualização explícita do manifesto.

## Ordem recomendada

1. Fazer revisão documental do Common Voice PT-BR (texto CC0) e de obras específicas da BNDigital.
2. Selecionar artigos SciELO CC BY 4.0 com metadados completos.
3. Separar conjuntos do dados.gov.br para fatos estruturados e indexá-los em RAG.
4. Revisar itens eduCAPES e GAIA-EDU para RAG didático.
5. Fazer análise de compatibilidade do Jabuticaba e de fontes de código.
6. Montar corpus de pré-treino equilibrado e deduplicado.
7. Só então executar treinamento experimental BPE 2048/contexto 220, preservando o checkpoint 1024/256.
8. Avaliar o novo checkpoint com benchmark independente antes de qualquer SFT.

## Estado nesta revisão

- PR #74 (tokenizer BPE 2048/contexto 220) mesclada; nenhum treino executado.
- As novas fontes permanecem candidatas ou bloqueadas.
- Nenhum arquivo de dados foi baixado, aprovado ou adicionado ao corpus ativo.
- O gate de proveniência da publicação continua ativo.


## Atualização de fontes verificadas — 23/12/2026

### Common Voice PT-BR (nova release)

A Mozilla anunciou em 15/12/2026 as versões Scripted Speech 28.0 e Spontaneous Speech 6.0. O anúncio informa que pt-BR foi habilitado pela primeira vez em Spontaneous Speech 6.0. Os datasets ficam no Mozilla Data Collective; a documentação declara CC0 para datasets de idioma e exige que não se tente identificar os participantes.

Tratamento definido:
- Scripted Speech 28.0: usar somente texto validado de `validated.tsv`, como suplemento lexical/ortográfico.
- Spontaneous Speech 6.0: usar apenas transcrições humanas explicitamente marcadas como validadas, se existirem no pacote pt-BR baixado.
- Não usar áudio, caminho de áudio, IDs de locutor/cliente ou dados demográficos.
- Não usar nenhum dos dois conjuntos como diálogo SFT; respostas espontâneas isoladas não são conversas multi-turno.
- A release exata, licença exibida, número de linhas PT-BR, contagem de transcrições validadas e SHA-256 ainda precisam ser registrados após o download pelo Mozilla Data Collective. Nenhum volume foi presumido e nenhuma fonte foi aprovada automaticamente.

### Nova entrada de diálogos humanos originais

Como não foi encontrada outra coleção pública que reúna, ao mesmo tempo, diálogos pt-BR humanos, licença compatível e direitos verificáveis por autor, a expansão de SFT terá uma trilha de contribuições voluntárias originais. A minuta de consentimento está em `corpus_conversas/TERMO_CONTRIBUICAO_DIALOGOS_HUMANOS.md`; ela exige revisão jurídica antes de qualquer assinatura/coleta.

O novo auditor `scripts/auditar_dialogos_humanos_ptbr.py` bloqueia origem sintética/model-generated, ausência de consentimento CC BY 4.0 individual, escopo sem treinamento comercial/adaptação/distribuição de checkpoint, PII óbvia, ausência de revisão independente, duplicações e vazamento de autores/famílias entre splits. Ele não produz dataset de treino e mantém `training_permission=false` e `sft_started=false`.

Nenhuma conversa voluntária foi coletada neste commit. O pacote OASST aprovado permanece separado; os 31 casos de benchmark continuam proibidos no corpus e não serão usados para corrigir exemplos de treino.
