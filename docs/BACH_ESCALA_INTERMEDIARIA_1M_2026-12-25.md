# BACH — escala intermediária experimental (1M)

**Branch:** `bach-escala-intermediaria-1m`  
**Base:** PR #351, commit `aaf534fea23579dcf18eb9f9dd59691b75439326`  
**Estado:** branch própria; PR #353 permanece draft e sem merge.

## Resultado real de referência

O piloto concluído no Kaggle informou: 556.896 parâmetros; 20.688.291 tokens de treino; 2.720 passos; perda final de validação 6,1508; 41 tensores alterados; avaliação lexical 6/200 executada somente depois do treino. O portão solo liberou 12 fontes e bloqueou 0. Os casos congelados ficaram fora.

A avaliação lexical 6/200 é somente uma medida lexical e não representa aprovação de conversa normal. Os 41 tensores alterados demonstram atualização de pesos, não qualidade conversacional.

## Perfil proposto

| Campo | Valor |
|---|---:|
| Parâmetros estimados | 984.776 |
| Byte-BPE | 2.048 |
| Contexto | 256 |
| Largura | 136 |
| Camadas | 3 |
| Cabeças | 4 |
| Piso | 20 tokens/parâmetro |
| Tokens mínimos | 19.695.520 |
| Tokens informados no piloto | 20.688.291 (total; pré-treino exclusivo ainda precisa ser recontado) |
| Margem | 992.771 (4,80%) |

A fórmula de contagem foi corrigida para incluir QKV, projeção e MLP de cada bloco: `vocab*width + context*width + layers*(12*width*width + 13*width) + 2*width`. O teste de referência reproduz os 556.896 parâmetros medidos no perfil anterior (vocab 2.048, contexto 256, largura 96, 3 camadas), evitando repetir a subcontagem anterior. A contagem exata será conferida em `sum(p.numel()...)` na criação do modelo. O limite de tokens não pode ser reduzido para fazer o treino passar.

### T4: memória e tempo

A Tesla T4 dispõe tipicamente de 16 GiB. Para este perfil, pesos FP32 ficam perto de 4 MB; gradientes e estados AdamW adicionam poucas dezenas de MB. A memória dominante é ativação/atenção e buffers do framework. Planejamento conservador: 3–6 GiB de uso total, a confirmar por pico de memória CUDA durante benchmark; não é uma garantia.

A contagem informada de 20.688.291 é total de treino e ainda não foi comprovado quanto pertence exclusivamente ao pré-treino; o número elegível só será conhecido depois da separação por finalidade e da tokenização. Portanto, 984.776 parâmetros é um teto provisório, não autorização para treinar. O tempo absoluto não pode ser inferido do número de passos sem a duração/throughput medido do piloto. O novo perfil tem cerca de 1,77x os parâmetros anteriores e usa o mesmo orçamento aproximado de tokens; a estimativa inicial é até cerca de 1,77x o tempo anterior, sujeita a benchmark de aquecimento de 100 passos. O notebook deve registrar tokens/s, segundos por passo, pico de memória alocada/reservada e ETA após o aquecimento, sem prometer uma duração antes dessa medição.

## Separação de fases

1. **Pré-treino:** somente fontes que passaram pelo portão e declaram explicitamente `pretraining`; tokenizer e corpus de pré-treino não podem incorporar fontes exclusivamente SFT.
2. **SFT conversacional:** etapa separada, montada somente com fontes `sft` do `fontes.json` principal que passaram pelo portão solo e pela allowlist desta rodada. Não há manifesto separado nem exigência de parecer humano independente para liberar a fonte. A auditoria automática remove duplicatas, mede padrões de abertura e quatro-gramas e registra fontes/exemplos excluídos; não gerar mensagens prontas sintéticas para preencher volume.
3. O SFT é montado diretamente dos registros `sft` presentes no `fontes.json` principal que passaram pelo portão solo e pela allowlist desta rodada. Não há manifesto SFT separado nem bloqueio por parecer independente. Repetições, respostas longas e famílias de fonte são auditadas; as exclusões e motivos ficam no relatório.
4. Os conjuntos privados não são copiados, abertos, tokenizados ou usados. Os 31 casos congelados permanecem fora de pré-treino, SFT, validação, RAG e exemplos sintéticos.
5. A avaliação de 200 permanece separada, com hash esperado, e só é aberta depois de todas as fases autorizadas concluídas; serve exclusivamente para medir.

## Checkpoints e evidências

Manter checkpoint retomável com compatibilidade baseada em arquitetura/parâmetros, tokenizer e hashes/tokens dos splits do pré-treino; salvar baseline antes do primeiro passo. A assinatura integral do run pode mudar (por exemplo, LR ou acumulação) sem invalidar a retomada quando esses três elementos forem idênticos. Para diferenças relevantes, registrar a razão e iniciar do baseline sem bloquear fontes. No SFT, a compatibilidade inclui arquitetura, pesos-base, tokenizer, hashes/fontes conversacionais, contexto e mistura; alterações de etapas/AMP/hiperparâmetros são registradas separadamente. Ausência de checkpoint em outputs anteriores apenas inicia novo checkpoint, sem alterar a elegibilidade das fontes. Comparar cada tensor com baseline e registrar perda, passos, tokens vistos, throughput e memória. Guardar exemplos reais bons e ruins com origem e split, sem copiar conteúdo privado nem avaliação. Não converter CI verde em aprovação neural.

## Teste de execução

O teste novo compila e executa a função de um passo do notebook com doubles determinísticos, cobrindo zero_grad, batches, backward, clipping, optimizer.step e scaler.update. A simulação SFT monta as fontes de um único manifesto solo, exclui fonte fora da allowlist com motivo e executa a primeira etapa de otimização. Há testes para retomada com mudança da assinatura integral sem mudança da base e para incompatibilidade real. CI atual: 17 testes do portão solo e 25 testes do notebook aprovados. A simulação não substitui uma sessão Kaggle real com CUDA nem prova convergência.

## O que ainda falta

- Confirmar a contagem real de parâmetros no modelo instanciado.
- Recontar tokens exclusivamente de pré-treino após separar fontes `pretraining` e `sft`; se ficar abaixo de 19.695.520, não iniciar o treino.
- Medir tokens/s e pico de memória na Tesla T4.
- Executar o treino intermediário e confirmar checkpoint retomável, loss e comparação de tensores.
- Recontar os tokens de respostas e auditar naturalidade/repetição dos dados reais SFT; as fontes permitidas passam pelo mesmo manifesto principal e portão solo.
- Avaliar exemplos reais bons/ruins e medir a avaliação 200 somente após o treino, sem usar seus itens para ajuste.
- Exigir avaliação neural independente antes de qualquer alegação de conversa aprovada.
