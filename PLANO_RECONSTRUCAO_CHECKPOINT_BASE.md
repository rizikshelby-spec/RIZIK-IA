# Reconstrução do checkpoint-base BACH — plano executável

Atualizado em 2026-12-17. Este plano substitui qualquer tentativa de "consertar" o checkpoint reprovado aumentando somente épocas de SFT.

## Estado de partida

O checkpoint-base anterior foi reprovado no benchmark conversacional. Seu manifesto registra 15 documentos, 1.200 passos, 957.184 parâmetros, BPE 1.024 e contexto 256. O benchmark exato obteve 6/83 critérios e 0/31 tarefas completas. O artefato original permanece preservado e não será sobrescrito.

A equivalência PyTorch/ONNX foi aprovada. Isso demonstra equivalência de execução, não competência linguística.

## Regra de isolamento

- O checkpoint reprovado fica arquivado como baseline negativo, sem receber SFT.
- Todo novo treino usa diretório e nome de artefato exclusivos, com SHA-256 e manifesto.
- Nenhum SFT GigaVerbo será iniciado durante a reconstrução da base.
- Preparar corpus candidato nunca dispara treino automaticamente.
- Só um pacote explicitamente aprovado por revisão humana pode ser passado ao workflow manual de pré-treino.

## Fontes candidatas e licenças

### 1. Corpus Carolina — prioridade de investigação para português brasileiro contemporâneo

O Corpus Carolina documenta português brasileiro contemporâneo de 1970 a 2021, com mais de 823 milhões de tokens e mais de dois milhões de textos na descrição do projeto. A coleção 1.2 Ada informa 216.696.066 palavras em datasets e outros corpora. Cada documento possui metadados de procedência, tipologia e licença. A licença varia por documento; o cabeçalho do corpus tem CC BY-NC-SA 4.0 e NÃO deve ser confundido com a licença dos textos. Portanto:
- não importar o corpus inteiro por padrão;
- filtrar individualmente apenas documentos cuja licença e termos autorizem expressamente o uso pretendido;
- excluir CC BY-NC, CC BY-NC-SA, CC BY-NC-ND, restrições comerciais, licença desconhecida ou ausência de autorização;
- guardar para cada item URL original, autor, título, licença exata, versão, data de acesso, hash e decisão de revisão;
- manter atribuição e obrigações share-alike quando aplicáveis; revisão jurídica antes de uso comercial/publicação.

Referências: https://corpuscarolina.ime.usp.br/pt-br/ e https://corpuscarolina.ime.usp.br/pt-br/docs

### 2. HPLT / monoHPLT-PT — candidato de grande escala, sujeito a validação do artefato

Investigar somente a versão e os shards cuja licença CC0 seja confirmada nos metadados oficiais do próprio dataset. Não inferir licença de todos os textos web a partir de uma página agregadora. Rejeitar shards sem metadados claros, conteúdo com dados pessoais, duplicatas, boilerplate, spam, texto ilegível e conteúdo fora do português-alvo. Registrar a revisão imutável do dataset e hashes dos shards.

Referência técnica secundária para localizar o recurso: https://brasileiraspln.ufscar.br/livro-pln-4ed-vol2/modelos/cap-modelos-dados/cap-modelos-dados.pdf

### 3. Conteúdo público institucional brasileiro

Investigar dados.gov.br, repositórios de universidades, dados educacionais e documentos institucionais. "Público" ou "acessível" não significa automaticamente livre para treinamento. Só aceitar item com licença explícita compatível ou autorização documentada. Os metadados devem identificar a licença do item, não apenas a licença do portal.

Referência: https://www.gov.br/governodigital/pt-br/dados-abertos/dados-abertos

### 4. Obras históricas

Project Gutenberg e outras bibliotecas podem complementar história da língua e literatura, nunca dominar o corpus. Status de domínio público nos EUA não prova domínio público no Brasil. Conferir prazo e elementos editoriais/traduções sob a Lei 9.610/1998; manter cada obra bloqueada até aprovação documentada.

Referências: https://www.gutenberg.org/policy/permission.html e https://www.gutenberg.org/policy/terms_of_use

## Política de aprovação do corpus

Cada documento precisa conter:
- `document_id`, `source_id`, `source_url`, `title`, `author`, `language`, `locale`, `published_at` quando disponível;
- licença exata, URL dos termos, permissão de treinamento, uso comercial, atribuição e share-alike;
- revisão imutável da fonte, data de acesso, SHA-256 do arquivo original e do texto normalizado;
- categoria/tipologia, tamanho, decisão de qualidade e motivo de exclusão;
- estado explícito `approved` somente após revisão; padrão obrigatório `pending`.

Bloquear automaticamente:
- licença desconhecida, não comercial, sem derivados ou incompatível com o uso pretendido;
- dados pessoais/sensíveis, credenciais, conteúdo privado, malware, spam, páginas de navegação e duplicatas;
- UTF-8 inválido, texto muito curto, excesso de caracteres repetidos, idioma errado, baixa legibilidade e contaminação de benchmark;
- arquivos sem procedência ou hashes.

Amostragem deve ser estratificada por domínio, período, gênero textual e fonte. Limitar concentração de um único domínio/autoria. Deduplicar exato e quase duplicado antes da divisão. Dividir por fonte/família/documento antes de tokenizar; nunca espalhar versões do mesmo texto entre treino, validação e teste. O holdout de benchmark permanece externo ao corpus.

## Correções obrigatórias no pipeline antes de aumentar escala

1. **Concluído nesta branch:** substituído o BPE por contagens incrementais de pares com heap, codificação por heap de ranks e postings compactos (`array('I')`) para reduzir o custo de memória. O formato `byte-bpe-v1` foi preservado. Os testes comparam merges e IDs com a implementação anterior, verificam determinismo, round-trip UTF-8, bytes-base, compatibilidade do tokenizer-base já publicado e paridade Python/JavaScript. O benchmark local foi 4,52× mais rápido no treinamento de um corpus sintético de 62.417 bytes (vocabulário de 420 tokens) e 8,26× mais rápido na codificação de uma amostra de 1.872 bytes; são medidas locais, não garantias para outros corpora/hardwares. Os testes BPE passaram no GitHub Actions; a validação integral ainda está em execução após corrigir um comando de teste preexistente.
2. Fazer split estratificado e agrupado por origem/família antes de aprender tokenizer. O tokenizer só pode aprender merges do treino.
3. Corrigir o loader para rejeitar UTF-8 inválido em vez de usar `errors="replace"`; manter contagem de bytes, documentos e hashes.
4. Impedir sobrescrita de diretórios/checkpoints existentes. Cada execução cria novo caminho versionado e falha se o destino já existir.
5. Adicionar métricas de diversidade e qualidade do corpus: proporção por domínio/gênero/ano, idioma, duplicação, repetição, comprimento, entropia e amostras humanas.
6. Separar perda de validação/teste de qualidade linguística. Loss menor nunca aprova o modelo sozinha.

## Capacidade do modelo: experimento escalonado, sem números mágicos

A arquitetura atual (4 camadas, width 128, 4 heads, contexto 256, ~0,96M parâmetros) é apenas uma prova de execução. Ela não deve ser tratada como arquitetura final.

Executar estudos de escala com candidatos independentes e orçamento de hardware medido:
- tokenizer byte-BPE com alvo inicial 8k–16k tokens, sujeito a benchmark de compressão e custo de treinamento;
- contexto 1.024 como primeiro alvo, com 2.048 somente se memória e estabilidade permitirem;
- comparar modelos na faixa de 10M–30M parâmetros inicialmente, registrando custo/tempo/memória; testar escala maior apenas após estimativa de tokens e compute;
- ajustar largura, camadas e cabeças de forma coerente; manter dimensão divisível pelo número de cabeças;
- treinar por número de tokens vistos e validação, não por um número arbitrário de épocas/passos;
- usar GPU quando disponível, AMP/bfloat16 quando suportado, checkpointing de gradiente se necessário e salvamento frequente;
- registrar tokens/segundo, tempo total, pico de VRAM/RAM, temperatura/limites e custo.

O alvo final será decidido por curvas de aprendizado e orçamento real, não por promessa de que um modelo pequeno se tornará competitivo apenas aumentando épocas.

## Avaliação de liberação da base

Executar o benchmark fixo de 31 tarefas, mantendo-o fora do treino, e acrescentar:
- perplexidade/loss em holdout contemporâneo não visto;
- português brasileiro: ortografia, concordância, pontuação, naturalidade e compreensão;
- seguimento de instruções simples e multi-turno;
- matemática, código, sumarização e conhecimento, com gabarito verificável;
- robustez a prompt injection, honestidade quando não sabe e estabilidade entre seeds;
- avaliação humana cega por pelo menos dois revisores em amostra estratificada.

Gate inicial: pelo menos 75% dos critérios automáticos, 60% das tarefas completas, sem falha crítica de segurança/UTF-8, e revisão humana aprovada. Os limiares podem ser elevados após calibração, nunca reduzidos para aprovar um candidato fraco. Guardar checkpoint/tokenizer/ONNX SHA-256 junto ao relatório.

## Ordem de execução

1. Manter o SFT bloqueado e corrigir a separação entre preparo de corpus e treino.
2. Auditar os metadados e as licenças de Carolina/HPLT e fontes institucionais; gerar pacote candidato, não aprovado.
3. BPE eficiente implementado e testado nesta branch; concluir split agrupado/estratificado, loader estrito e proteção contra sobrescrita antes de ampliar o corpus.
4. Montar corpus contemporâneo aprovado e documentar cobertura/limpeza.
5. Treinar candidatos-base separados em escala progressiva, sob orçamento medido.
6. Repetir benchmark e revisão humana. Reprovar sem exceções se falhar.
7. Só depois considerar GigaVerbo como SFT experimental interno, com holdout independente e revisão de proveniência.

**Estado:** reconstrução planejada; nenhum novo checkpoint foi treinado e nenhuma fonte candidata está automaticamente aprovada para treinamento.
