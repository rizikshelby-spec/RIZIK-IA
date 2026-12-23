# Avaliação da linguagem-base da BACH — continuações em texto reservado

## Por que esta avaliação existe

O checkpoint-base BACHGPT de 2.215.296 parâmetros e o candidato compacto de 68.928 parâmetros foram pré-treinados com o mesmo corpus Gutenberg e Byte-BPE v2 de vocabulário 2.048. O tokenizer é idêntico por SHA-256; o hash do fluxo de texto e a atribuição de obras também coincidem.

O checkpoint maior já foi exportado e treinado no workflow Gutenberg; sua loss de validação registrada foi 4,8752 e a loss de teste 4,8225. O benchmark conversacional BACH-HUMAN-PT-v1 resultou em 0/31 casos. O candidato compacto também resultou em 0/31.

**Esse benchmark de perguntas não é, sozinho, um teste válido de coerência de um modelo-base sem SFT.** O formatador envia `Usuário: ... BACH:`, isto é, um prompt de instrução/conversa. O pré-treino dos dois checkpoints usou livros, não exemplos de pergunta/resposta; portanto, esse resultado avalia uma capacidade que ainda não foi ensinada pelo SFT. A amostra gerada continua sendo um sinal de alerta, mas não isola a habilidade de modelar/continuar texto literário.

## O que a avaliação faz

O workflow `.github/workflows/avaliar-bachgpt-base-continuacao.yml` é somente leitura. Ele não treina, não modifica pesos, não executa SFT/DPO e não publica checkpoint.

1. Reconstrói e valida os mesmos 12 textos autorizados, mantendo 10 obras no treino, uma na validação e uma no teste.
2. Confirma SHA-256 idêntico do corpus e do Byte-BPE 2048 para o modelo de 68.928 parâmetros e o de 2.215.296.
3. Calcula loss determinística em janelas iguais para treino, validação e teste; calcula bits por byte, além de tokens de treino por parâmetro.
4. Para cada modelo, usa três prefixos em posições diferentes da obra reservada de teste e gera continuações livres, sem os marcadores `Usuário:` e `BACH:`.
5. Preserva os textos gerados no artefato para revisão humana.

## Como interpretar

- Menor loss e menor bits/byte em validação/teste indicam melhor ajuste preditivo aos textos reservados; não provam por si só fluência humana.
- Uma diferença grande entre treino e validação/teste pode indicar sobreajuste.
- As continuações precisam ser lidas por uma pessoa para avaliar gramática, palavras válidas, coerência entre frases e continuidade narrativa.
- O EOS é registrado, mas não é esperado obrigatoriamente dentro de 128 tokens de uma obra longa. Ausência de EOS em um trecho de livro não constitui, isoladamente, falha de geração.
- A capacidade de responder perguntas e conversar só deve ser medida depois com avaliação apropriada, incluindo SFT, sem confundir esses resultados com a capacidade de linguagem-base.

## Artefatos de referência

- Checkpoint base 2.215.296: execução 50875349309, artefato `bachgpt-v2-gutenberg-base-candidate`.
- Candidato compacto 68.928 / BPE 2048: execução 50912548154, artefato `bachgpt-small-scale-tokenizer-comparison`.
- Corpus: SHA-256 `086876b93b044ac8d331b408f6c1861fc27517adf92a90f7af57bdf9982c4b56`.
- Tokenizer BPE 2048: SHA-256 `cc5e429974654155394e510108e40c7088b74796d0964fc961f28e7cb87dc163`.

Nenhum candidato é aprovado por esta avaliação. O gate de publicação permanece independente e bloqueado.
