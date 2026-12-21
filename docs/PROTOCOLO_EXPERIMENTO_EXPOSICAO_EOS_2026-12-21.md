# Protocolo pré-registrado — exposição EOS BACHGPT

Data: 21/12/2026  
Escopo: experimento controlado de pré-treino, sem promoção/publicação.

## Comparações

- A: correção do índice de amostragem, `--eos-window-fraction 0`.
- B: mesma correção, arquitetura, tokenizer, corpus, seed, passos, batch e avaliação; `--eos-window-fraction 0.10`.
- C (somente se B justificar): mesmas condições; fração 0.20.

A e B são a comparação primária. Não alterar simultaneamente corpus, arquitetura, seed, orçamento, early stopping ou hiperparâmetros. Registrar os valores efetivos e hashes dos dados/checkpoint.

## Critérios definidos antes dos resultados

B será considerado evidência de melhora específica de EOS somente se:

1. A loss média de alvos EOS no conjunto de validação cair pelo menos 20% em relação a A (cross-entropy, mesmo conjunto de janelas e mesma tokenização).
2. A loss de alvos não-EOS em validação não piorar mais de 5% em relação a A.
3. A taxa de EOS gerado no benchmark de geração for reportada separadamente; aumento de EOS sozinho não é sucesso conversacional.
4. A qualidade de continuação e o benchmark conversacional forem avaliados separadamente, com os mesmos prompts e limites. Nenhum ganho de EOS pode ser descrito como coerência se as respostas continuarem incoerentes.
5. Reportar contagem de EOS, posições, quantidade de inícios de janela distintos elegíveis para oversampling e fração efetivamente reservada. Não declarar generalização se a melhora estiver restrita a contextos de treino.

Se qualquer item não for mensurável, marcar como inconclusivo, não como aprovado. Os limiares são critérios experimentais operacionais, não garantias universais.

## Diversidade de janelas EOS

Uma posição EOS pode ser alvo em até 220 janelas distintas (contexto 220). Com 10 EOS bem separados, espera-se até aproximadamente 2.200 inícios de janela distintos elegíveis, não apenas 10 janelas. O código registra a contagem exata e as posições. O oversampling sorteia com reposição entre esses inícios; portanto, reportar tanto o total de sorteios quanto o número de inícios únicos disponíveis.

## Loss por classe

O manifesto final deve conter, para treino, validação e teste:
- contagem de alvos EOS e não-EOS avaliados;
- cross-entropy média de alvos EOS;
- cross-entropy média de alvos não-EOS.

A loss agregada permanece registrada, mas não substitui as duas métricas por classe.

## Segurança experimental

Não modificar nem sobrescrever checkpoints anteriores. Não mesclar automaticamente esta branch em main. Não publicar nem ativar candidato com base apenas em EOS, loss ou sucesso de CI. Aprovação exige avaliação independente e inspeção humana.
