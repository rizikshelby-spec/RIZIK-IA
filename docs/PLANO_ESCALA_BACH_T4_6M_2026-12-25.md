# Próxima escala da BACH — perfil Tesla T4 5,92M

**Branch:** `bach-escala-t4-6m-20261225`  
**Base:** PR #355 / `bach-sft-decoding-validacao-20261225`  
**Estado:** proposta experimental, sem treino, sem merge e sem aprovação.

## Linha de base recebida

| Medida | Resultado |
|---|---:|
| Modelo intermediário | 984.776 parâmetros |
| Pré-treino | 19.964.794 tokens |
| Perda de validação | 5,1151 |
| SFT | 6.094 exemplos após filtro |
| Tokens-alvo assistant no treino SFT | 547.301 |
| Avaliação lexical posterior | 1/200, somente medição |

Esses números são a linha de base informada pelo proprietário; esta PR não os reexecuta nem os valida independentemente.

## Dimensionamento da próxima arquitetura

O notebook usa a fórmula de parâmetros do Transformer implementado, incluindo embeddings de token/posição, projeções QKV, projeção de atenção, MLP, normalizações e embedding de saída amarrado:

`P = V·W + C·W + L·(12·W² + 13·W) + 2·W`

Perfil proposto:

| Campo | Valor |
|---|---:|
| Vocabulário BPE | 4.096 |
| Contexto | 512 tokens |
| Largura | 256 |
| Camadas | 6 |
| Cabeças | 8 |
| Parâmetros calculados | **5.918.720** |
| Piso de dados (20 tokens/parâmetro) | **118.374.400 tokens BPE de treino** |
| Passos teóricos a batch efetivo 8.192 tokens | 14.450 |

É um salto de aproximadamente **6,01× em parâmetros** sobre 984.776, com vocabulário 2× e contexto 2×. O perfil é conservador para uma Tesla T4 de 16 GB em FP16, micro-batch 2, acumulação 8 e atenção SDPA; ainda exige preflight real de memória. O número exato de parâmetros será recontado pelo próprio modelo após a instanciação e o gate usa os tokens BPE medidos, nunca a estimativa de caracteres.

## Orçamento de corpus licenciado

O alvo mínimo de **118.374.400 tokens** é exclusivamente o split `train`. Planejamento total inicial: aproximadamente **131,5M tokens**, distribuídos por documento/família, com 90% treino (118,37M), 5% validação (6,57M) e 5% teste (6,57M). São metas, não volumes já encontrados ou baixados.

Proposta de alocação do split train, a recalibrar com os arquivos que efetivamente passarem pelo manifesto:

| Família de dados | Meta train | Regra de admissão |
|---|---:|---|
| Wikipédia PT | 59,19M (50%) | Texto com licença CC BY-SA 4.0 verificada no snapshot/artigo; registrar revisão, URL, atribuição e alterações. |
| Literatura em domínio público | 29,59M (25%) | Verificar obra, autor, data de morte/publicação e domínio público no Brasil; não presumir que catálogo ou digitalização estrangeira libera cada item. |
| Atos oficiais | 17,76M (15%) | Só atos/documentos cujo regime de reutilização e versão exata estejam comprovados; DOU/snapshot sem licença clara fica fora com motivo. |
| Conversas Apache-2.0 | 11,84M (10%) | Apenas arquivos com licença e autorização exatas para treino, uso comercial e distribuição do checkpoint; filtro de repetição antes da tokenização. |

As porcentagens são alvos de composição, não exigências para bloquear fontes individuais. Se uma família não atingir sua meta, não completar com material sem licença: registrar déficit e continuar somente com fontes elegíveis, desde que o total de treino ainda alcance 118.374.400 tokens. Se não alcançar, o treino permanece bloqueado por escala.

### Obrigações e bloqueios

- **Wikipédia:** manter atribuição por artigo/revisão ou meio equivalente, URL e histórico/revisão, licença e aviso de alterações; observar ShareAlike. A compatibilidade entre CC BY-SA e a distribuição de pesos do modelo exige avaliação jurídica específica; a licença permitir uso comercial do texto não resolve automaticamente a classificação jurídica dos pesos.
- **Literatura:** registrar evidência de domínio público no Brasil para cada obra e a proveniência da transcrição/edição. Project Gutenberg, por exemplo, alerta que o status nos EUA não garante o status em outros países.
- **Atos oficiais:** não inferir domínio público nem licença ampla apenas por ser documento governamental. A fonte exata e a regra de reutilização precisam estar documentadas.
- **Apache-2.0:** guardar licença e avisos, atribuição/origem, versão do corpus e permissão explícita para treinamento e uso comercial. Repetições e near-duplicates são removidos com relatório por fonte.
- Fonte sem licença clara, hash ausente/divergente, permissão comercial/treino ausente, em quarentena ou reprovada é excluída com código e motivo; ela não bloqueia as fontes licenciadas.
- Manter o histórico independente **44 documentos / 132 slots / 0 pareceres concluídos**. Não fabricar revisões.
- OASST permanece em quarentena.
- Não criar manifesto SFT separado: todos os registros elegíveis continuam no único `fontes.json` principal. Cada arquivo tem ID, URL/evidência, licença, obrigações, permissões, SHA-256 real, split, famílias/autoria, status e usos autorizados.

### Splits sem vazamento

1. Split definido antes de fragmentar/tokenizar, no nível de obra/documento/conversa e família de origem.
2. Uma obra e suas versões, páginas/partes, traduções ou cópias permanecem no mesmo split.
3. Literatura: agrupar por obra e autor; não deixar capítulos/edições do mesmo livro atravessarem train/validation/test.
4. Wikipédia: agrupar por artigo e detectar cópias/near-duplicates e conteúdo espelhado; revisão de página e histórico ligados ao artigo.
5. Atos: agrupar por ato, versões e séries documentais correlatas.
6. Conversas: conversa inteira e identidade de origem no mesmo split; remover duplicatas exatas e repetição estrutural antes de tokenizar.
7. Hashes SHA-256 dos bytes originais e normalizados, hash do manifesto e hash de cada split ficam no relatório/checkpoint. Colisão entre splits bloqueia o treino.

## Notebook e evidências exigidas

- Perfil padrão passa a ser `t4_5m9`, mas `DRY_RUN=True` continua padrão.
- Portão solo é mantido e roda antes do tokenizer/otimizador; nenhuma fonte é liberada por este documento.
- Gate de escala verifica **tokens BPE reais no train >= 118.374.400**.
- Checkpoints retomáveis incluem modelo, otimizador, scaler, passo, RNG, configuração, hashes do manifesto, tokenizer e splits; retomada incompatível é recusada.
- Registrar loss de validação antes/depois, histórico por passo, comparação tensor a tensor, parâmetros/tensores alterados, hashes e integridade.
- Salvar exemplos reais bons e ruins de validation/test com origem, split, decodificação, EOS, contagem de tokens e rótulo de revisão pendente. Não transformar exemplos sintéticos de teste em evidência real.
- Seleção de decodificação continua somente em validation; test é inspeção, não seleção.
- Avaliação de 200 perguntas permanece fechada até pré-treino e SFT terminarem; depois é apenas medição, sem tuning, treino ou escolha de parâmetros.
- Os 31 casos congelados ficam fora de treino, SFT, validação, test, RAG, embeddings, síntese e tuning.

## Tempo no Kaggle gratuito

Não há benchmark de tokens/s medido para este perfil. Para **118.374.400 tokens**, cenários de planejamento em uma T4:

| Throughput sustentado | Tempo de GPU |
|---:|---:|
| 500 tokens/s | 65,8 h |
| 1.000 tokens/s | 32,9 h |
| 1.500 tokens/s | 21,9 h |
| 2.000 tokens/s | 16,4 h |
| 3.000 tokens/s | 11,0 h |

Com referência de 30 GPU-h/semana e sessões até 12 h, 500 tokens/s excederia uma semana; 1.000 tokens/s exigiria ao menos duas semanas/quota semanal e cerca de três sessões; 1.500–2.000 tokens/s exigiria aproximadamente duas sessões e caberia em uma semana; 3.000 tokens/s poderia caber em uma sessão, sem margem para preflight/validação/checkpoints. São divisões aritméticas, não promessas. Medir tokens/s após um curto smoke de treino real, somente depois de todo o gate aprovado, e então recalcular. O notebook mantém teto interno de 10 h por sessão para salvar com margem.

## O que falta para conversa normal

1. Reunir e validar os 118,37M tokens BPE de treino e splits separados.
2. Preflight real do manifesto e hashes, incluindo decisão jurídica sobre CC BY-SA e pesos.
3. Execução real do pré-treino T4 e artefatos completos.
4. SFT com fontes autorizadas, repetição filtrada e exemplos reais coerentes.
5. Inspeção humana de respostas boas e ruins; loss e lexical score não substituem isso.
6. Avaliação neural independente; manter o limiar de pelo menos 20/23 sem antecipar casos congelados.
7. Só depois, avaliação 200 como medição isolada.
8. Nenhuma aprovação conversacional ou publicação é presumida por CI verde.

## Próximo passo executável

No Kaggle, anexar o `fontes.json` principal e os arquivos licenciados, executar primeiro o notebook em `DRY_RUN=True`, revisar bloqueios e conferir a contagem BPE por split. Não alterar para `False` até o train superar 118.374.400 tokens e todos os gates de direitos, hashes, split e memória passarem.
