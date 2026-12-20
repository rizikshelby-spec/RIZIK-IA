# Experimento BACHGPT: BPE 2048 e contexto 220

## Diagnóstico do tokenizer preservado

O checkpoint atualmente preservado continua usando vocabulário de 1.024 IDs: 256 bytes-base e 768 merges BPE. A inspeção do tokenizer salvo encontrou mediana de 3 bytes por token aprendido e percentil 90 de 5 bytes. Em uma amostra de português usada apenas para diagnóstico, palavras como "inteligência" foram divididas em 7 tokens e "extraordinário" em 8. Isso reduz a quantidade de texto que cabe na janela de contexto.

Esses exemplos demonstram fragmentação no tokenizer existente; não são uma avaliação de qualidade do corpus nem provam, por si só, que aumentar o vocabulário produzirá respostas melhores.

## Configuração experimental proposta

- Vocabulário BPE-alvo: 2.048 IDs (256 bytes-base + até 1.792 merges).
- Contexto: 220 tokens.
- Arquitetura: mesma largura, camadas e cabeças do experimento anterior, salvo alteração explicitamente revisada.
- O workflow exige que o vocabulário efetivamente produzido e o contexto coincidam com os valores solicitados.

A escolha de 2.048/220 segue a configuração experimental já definida para a próxima comparação. O resultado deverá ser comparado com o baseline preservado em compressão do português, perda de validação/teste, qualidade conversacional e benchmark independente.

## Correção de desempenho do treinador BPE

O treinador anterior recalculava frequências de todos os pares com loops Python a cada merge. O novo código usa contagem vetorizada NumPy, preservando a ordenação determinística dos pares e a regra de merge não sobreposto da esquerda para a direita. Um teste de regressão compara os merges produzidos com a implementação de referência em pequenos corpora, inclusive pares repetidos.

## Compatibilidade e preservação

A mudança do vocabulário altera as dimensões das embeddings e da projeção de saída. Portanto:

- o checkpoint 1.024/256 existente não é redimensionado nem sobrescrito;
- um candidato 2.048/220 precisa ser treinado como novo checkpoint-base;
- o artefato antigo permanece disponível para comparação;
- o SFT só poderá usar um checkpoint-base compatível, aprovado no benchmark e um corpus conversacional com permissões vigentes;
- nenhum treinamento é iniciado automaticamente por esta alteração.

O gate de proveniência da publicação continua ativo. O candidato novo não poderá ser promovido apenas por ter um vocabulário maior ou menor perda.
