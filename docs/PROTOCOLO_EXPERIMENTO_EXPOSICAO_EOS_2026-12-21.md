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

1. A loss média de alvos EOS no conjunto dedicado de validação EOS cair pelo menos 20% em relação a A (cross-entropy, mesmos textos, mesmas janelas e mesma tokenização). Esse conjunto deve conter pelo menos 30 textos curtos, com final natural, provenientes de obras/fontes distintas e aprovadas para avaliação, sem sobreposição com treino ou teste. Cada texto recebe exatamente um EOS terminal. A validação geral já existente (uma obra/um EOS) não é suficiente para esta decisão.
2. A loss de alvos não-EOS no mesmo conjunto dedicado de validação EOS não piorar mais de 5% em relação a A.
3. A taxa de EOS gerado no benchmark de geração for reportada separadamente; aumento de EOS sozinho não é sucesso conversacional.
4. A qualidade de continuação e o benchmark conversacional forem avaliados separadamente, com os mesmos prompts e limites. Nenhum ganho de EOS pode ser descrito como coerência se as respostas continuarem incoerentes.
5. Reportar contagem de EOS, posições, quantidade de inícios de janela distintos elegíveis para oversampling e fração efetivamente reservada. Não declarar generalização se a melhora estiver restrita a contextos de treino. Medir também a probabilidade média atribuída a EOS em posições não terminais (alvos não-EOS) do conjunto dedicado; aumento dessa probabilidade deve ser sinalizado como possível tendência a encerrar no meio do texto.

Se não houver pelo menos 30 textos curtos aprovados e independentes para validação EOS, os resultados de CE EOS serão classificados como **exploratórios**, sem validação da hipótese e sem decisão de aprovação/reprovação pelos limiares de 20%/5%. Não substituir a falta de exemplos por múltiplas seeds: seeds medem variação do treinamento, mas não aumentam o número de exemplos independentes de EOS. Se qualquer outro item não for mensurável, marcar como inconclusivo, não como aprovado. Os limiares são critérios experimentais operacionais, não garantias universais.

## Interpretação: hipótese estatística versus sucesso do produto

Os critérios de redução da cross-entropy de EOS (item 1) e de controle da loss não-EOS (item 2) são critérios de **aprendizado estatístico**. Quando satisfeitos, sustentam somente a conclusão de que a exposição direcionada a janelas com EOS foi uma alavanca eficaz para melhorar a aprendizagem estatística desses alvos, sem degradar além do limite definido os demais alvos.

Esses critérios **não confirmam, por si só, a causa do fracasso conversacional**, não demonstram comportamento emergente e não significam que a BACH aprendeu a conversar. É possível que A/B satisfaça ambos e continue com 0/31 casos conversacionais aprovados.

O **sucesso do produto (conversar)** é uma avaliação independente: deve ser medido pelo benchmark conversacional de 31 casos, com resultados, taxa de aprovação e análise de erros reportados separadamente. A avaliação de continuação de texto também permanece separada. Portanto:

- Se os critérios de CE passarem, concluir apenas: “hipótese de exposição a EOS apoiada neste experimento”.
- Se a avaliação conversacional continuar falhando, concluir que a melhoria estatística de EOS não resolveu o comportamento conversacional.
- Não declarar a causa raiz confirmada nem promover, publicar ou ativar o candidato apenas porque a CE passou.

## Fração efetiva reservada

A fração solicitada é convertida em número inteiro de janelas reservadas por batch por `ceil(batch × fração)`, com mínimo de uma janela quando a fração é positiva. Portanto, com batch 8:

- 10% solicita 0,8 janela, arredondada para 1: fração efetiva de 1/8 = **12,5%**.
- 20% solicita 1,6 janela, arredondada para 2: fração efetiva de 2/8 = **25%**.

O manifesto deve registrar fração solicitada, número reservado e fração efetiva calculada (`reservadas / batch`). Não relatar apenas o valor solicitado.

## Diversidade de janelas EOS

Uma posição EOS pode ser alvo em até 220 janelas distintas (contexto 220). Com 10 EOS bem separados, espera-se até aproximadamente 2.200 inícios de janela distintos elegíveis, não apenas 10 janelas. O código registra a contagem exata e as posições. O oversampling sorteia com reposição entre esses inícios; portanto, reportar tanto o total de sorteios quanto o número de inícios únicos disponíveis.

Elegível não é utilizado. O manifesto também registra, para todo o otimizador e inclusive quando `--eos-window-fraction` é 0:

- `sampled_window_draws_actual`: janelas sorteadas, com repetição;
- `sampled_unique_window_starts_actual`: inícios distintos realmente usados;
- `sampled_eos_window_draws_actual` e `sampled_unique_eos_window_starts_actual`: dentre as sorteadas, quantas tinham EOS no alvo;
- `eos_unique_windows_actually_used_coverage`: inícios únicos com EOS usados, dividido pelos inícios elegíveis.

A fração reservada continua sendo só a cota deliberada. Com fração 0 ela fica em zero, e a cobertura acima é a única medida da exposição real. Não tratar a lista de janelas elegíveis como se o modelo as tivesse visto.

## Loss por classe

O manifesto final deve conter, para treino, validação e teste:
- contagem de alvos EOS e não-EOS avaliados;
- cross-entropy média de alvos EOS;
- cross-entropy média de alvos não-EOS.

A loss agregada permanece registrada, mas não substitui as duas métricas por classe.

## Segurança experimental

Não modificar nem sobrescrever checkpoints anteriores. Não mesclar automaticamente esta branch em main. Não publicar nem ativar candidato com base apenas em EOS, loss ou sucesso de CI. Aprovação exige avaliação independente e inspeção humana.
