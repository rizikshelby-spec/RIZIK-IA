# Decisão canônica de autoria e splits da BACH — 23/12/2026

## Objetivo e estado

Este documento consolida as propostas divergentes das PRs #155 e #156 em **um único manifesto de proposta**:

`data/gutenberg_candidates/author-splits-canonical-2026-12-23.json`

O manifesto cobre os 14 eBooks candidatos da revisão Gutenberg de 23/12/2026. Cada obra aparece uma única vez em uma partição: `pretrain_train`, `validation_holdout`, `test_holdout` ou `hold`.

**Não é um manifesto aprovado para treino.** Todas as permissões por obra e no nível global continuam `false`; os hashes oficiais e dos textos limpos continuam nulos até o recebimento dos arquivos exatos e sua verificação independente.

## Split canônico proposto

| Partição | Obras | Autores |
|---|---|---|
| Pré-treino candidato | *A Falência* (#69229), *Cantos* (#74854), *A Intrusa* (#67594), *Historias Brazileiras* (#62525) | Júlia Lopes de Almeida, Gonçalves Dias, Visconde de Taunay |
| Validação holdout | *A Pata da Gazella* (#67831) | José de Alencar |
| Teste holdout | *O Cortiço* (#69187) | Aluísio Azevedo |
| HOLD | *O Atheneu* (#68541), *Innocencia* (#68635), *A Escrava Isaura* (#74475), *Ao Entardecer* (#62896), Gregório de Matos (#71724), *Ubirajara* (#38496), *O Guarany* vol. 1 (#67724), *O Guarany* vol. 2 (#67725) | Não utilizados em treino, validação ou teste |

O split preserva Machado de Assis e Lima Barreto como autores da base anterior de treino. José de Alencar e Aluísio Azevedo ficam fora de todo o treino e são autores inéditos e distintos entre validação e teste. As duas obras de *O Guarany* permanecem juntas em HOLD.

## Por que as propostas anteriores foram alteradas

- A PR #155 propunha Raul Pompéia para validação e José de Alencar para teste; a PR #156 propunha José de Alencar para validação e Aluísio Azevedo para teste. A primeira opção não é mantida porque *O Atheneu* foi colocado em HOLD devido à divergência de edição de 1888/1905 e à declaração de propriedade editorial.
- *A Escrava Isaura* também foi retirada do treino e colocada em HOLD: a folha de rosto contém uma reserva de direitos cuja extensão precisa ser esclarecida, apesar do prazo patrimonial da obra original.
- *Innocencia* fica em HOLD até separar texto, ilustrações de Alfredo Norfini e legendas.
- *Ao Entardecer* fica em HOLD por ser edição póstuma e exigir identificação do editor/compilador.
- Os volumes de *O Guarany* ficam juntos em HOLD por declaração expressa de reserva de direitos.
- *Ubirajara* fica em HOLD até conferir a edição de 1911 e o aparato de notas.
- O volume de Gregório de Matos fica em HOLD por divergência documental sobre a data de morte e pela biografia atribuída a Manuel Pereira Rebello.

## Bloqueio de diversidade ainda existente

A retirada dos títulos em HOLD reduz o texto novo proposto para o treino a **1.552.077 caracteres**. Somado à base literária anterior de 3.397.461 caracteres, a projeção dá aproximadamente **60,58% de concentração em Machado de Assis**. Portanto, a proposta canônica ainda falha o teto de 50% usado pela auditoria de diversidade anterior.

O número de cinco autores no treino (dois da base anterior + três novos) não resolve, por si só, a concentração. É necessário ampliar obras de autores adicionais com edição e direitos verificáveis e reexecutar o contador BPE real. A projeção por caracteres não substitui a medição BPE nem o preflight.

## Direitos, hashes e autorização

Para cada obra, o manifesto mantém:
- `training_permission=false`;
- `commercial_use_allowed=false`;
- `checkpoint_distribution_permission=false`;
- `legal_reviewed=false`;
- `official_source_file_sha256=null`;
- `cleaned_text_sha256=null`.

Antes de qualquer promoção: receber o pacote oficial, registrar o checksum de origem, verificar a correspondência byte a byte, calcular hash do arquivo por obra e do texto limpo, conferir folha de rosto/edição, separar terceiros, revisar OCR/PII e obter uma segunda revisão humana independente.

## Validação automatizada

O script `scripts/validar_splits_autoria_canonico.py` verifica:
1. as 14 obras em partições exclusivas, sem lacunas ou duplicatas;
2. autoria de validação/teste inédita e disjunta do treino-base e do novo treino;
3. permissões de todos os itens em quarentena;
4. hashes nulos enquanto os arquivos oficiais não foram recebidos;
5. cálculo da projeção de concentração autoral;
6. bloqueio explícito quando a concentração excede 50%.

A validação estrutural não aprova direitos nem libera treinamento. A saída esperada nesta etapa é `valid_quarantined_proposal_with_blockers`.

## Condição de saída

O manifesto só poderá ser substituído por um manifesto de treino aprovado após: conclusão documental por obra; confirmação dos arquivos exatos e hashes; inclusão de novas obras autorizadas que resolvam a concentração; auditorias reais de diversidade/duplicação/contaminação; e preflight executado nos artefatos finais. O SFT continua bloqueado até todos os gates passarem.
