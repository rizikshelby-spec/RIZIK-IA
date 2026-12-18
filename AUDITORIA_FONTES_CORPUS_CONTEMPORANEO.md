# Auditoria de fontes para o corpus contemporâneo BACH

Data da verificação: 2026-12-17
Branch: `integrar-gigaverbo-v3-sft`

## Decisão executiva

**Nenhuma das fontes abaixo está aprovada automaticamente para pré-treinamento.** Este documento registra o que a documentação pública permite concluir e o que ainda precisa ser verificado por item. O workflow de reconstrução deve continuar bloqueado até existir um pacote `bach-corpus-base-aprovado` com manifesto completo, hashes e revisão documentada.

## 1. Corpus Carolina v1.2 Ada

- É uma fonte de português brasileiro contemporâneo (1970–2021), com volume divulgado de 823 milhões de tokens e mais de dois milhões de textos.
- A documentação oficial informa que os textos vêm de repositórios diversos e que cada documento tem licença própria em seus metadados.
- A licença CC BY-NC-SA 4.0 do cabeçalho do corpus não concede autorização geral para uso comercial de todos os textos.
- Decisão: **não baixar nem treinar o corpus integral**. Só considerar documentos individuais após ler e arquivar seus metadados, confirmar licença CC0/CC BY compatível com o uso pretendido, verificar titularidade/terceiros, atribuição e hash.
- Fontes: https://corpuscarolina.ime.usp.br/pt-br/docs ; https://sites.usp.br/corpuscarolina/creditos/ ; https://sites.usp.br/corpuscarolina/

## 2. SciELO

- A política pública do SciELO informa CC BY como padrão de atribuição de acesso aberto para periódicos indexados a partir de 2015; periódicos anteriores podem manter licença original.
- A declaração de política não substitui a licença efetiva do artigo individual nem a checagem de figuras, tabelas, anexos e conteúdo de terceiros.
- Decisão: **fonte candidata prioritária para seleção de artigos**, somente quando a página/PDF do artigo confirmar CC BY 4.0 ou CC0, titularidade e direitos sobre os elementos incorporados.
- Fontes: https://www.scielo.org/pt-br/sobre-o-scielo/declaracao-de-acesso-aberto/ ; https://www.scielo.org/documents/4/linhas-prioritarias-acao-2024-2028.pdf

## 3. HPLT 3.0

- A página do projeto descreve um conjunto monolíngue de grande escala, derivado de crawls web de 2012–2024 e distribuído em dezenas de terabytes.
- Essa descrição de escala e processamento não comprova, por si só, que cada documento/shard seja CC0 ou que todos os direitos subjacentes permitam o uso pretendido.
- Decisão: **não importar shards até obter e validar metadados oficiais de licença e proveniência por shard/documento**. O modelo HPLT BERT/GPT-BERT com licença Apache-2.0 não é o mesmo que uma licença dos dados de treinamento e não autoriza reutilizar os dados.
- Fontes: https://huggingface.co/datasets/HPLT/HPLT3.0 ; https://huggingface.co/HPLT/hplt_gpt_bert_base_2_0_por-Latn

## 4. Dados institucionais e eduCAPES

- A disponibilidade pública ou gratuita não é suficiente para comprovar autorização de treinamento e uso comercial.
- Decisão: manter como candidatas. Exigir licença aberta expressa no registro do item/conjunto, documentação, titularidade e revisão de dados pessoais e direitos de terceiros.

## Critérios de entrada no corpus aprovado

Cada documento precisa ter: identificador estável; URL original; título; autor/titular; data; idioma/variante; licença exata e URL dos termos; permissão de treinamento e uso comercial; atribuição/share-alike; revisão humana registrada; hash SHA-256 do original e do texto normalizado; família/origem para split sem vazamento.

Bloquear por padrão: licença ausente/ambígua, CC BY-NC, CC BY-NC-SA, CC BY-ND, material de terceiros não liberado, dados pessoais/sensíveis, conteúdo privado, texto corrompido, duplicação e contaminação do benchmark.

## Reconstrução do checkpoint

O checkpoint-base antigo permanece preservado como baseline reprovado. Não executar SFT GigaVerbo nem pré-treinamento com o corpus histórico antigo. A reconstrução só pode começar quando o pacote aprovado for criado e validado. O primeiro candidato de arquitetura deve ser um experimento separado, aproximadamente 10–30M parâmetros, BPE 8k–16k e contexto 1.024, sujeito a orçamento real de GPU/RAM e tokens disponíveis. Registrar curva de treino/validação, tokens vistos, tempo, memória, hashes e benchmark independente. A equivalência ONNX/PyTorch não é aprovação linguística.

**Estado atual:** pesquisa de fontes documentada; nenhum corpus contemporâneo está liberado para treinamento; nenhum novo checkpoint foi treinado.
