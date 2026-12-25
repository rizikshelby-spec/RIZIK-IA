# Auditoria Common Voice PT-BR — 23/12/2026

## Decisão

Common Voice Scripted Speech 28.0 é uma fonte candidata relevante para ampliar a diversidade lexical e ortográfica do português brasileiro. Ainda não está aprovada para treinamento: falta fixar e revisar o cartão exato do Mozilla Data Collective para o pacote Português (pt), confirmar seus termos de uso no acesso e executar a auditoria local dos TSVs baixados.

Common Voice Spontaneous Speech 6.0 em pt-BR não tem volume suficiente para SFT ou pré-treinamento nesta captura.

## Scripted Speech 28.0 — Português (pt), variante pt-BR

A Mozilla publicou o Scripted Speech 28.0 em 14/12/2026, com corte de gravações em 04/12/2026. O anúncio comunitário de 15/12/2026 confirma o lançamento e que o dataset fica disponível no Mozilla Data Collective.

O manifesto oficial `cv-corpus-28.0-2026-12-04.json` (repositório `common-voice/cv-dataset`, commit `815421ee66e21d5f7a7e304329316c116721b4e2`, blob Git `5fdc4b082e22c3fd54f304339a5936e6ee1ae362`) informa para o locale `pt`:

| Métrica | Total |
|---|---:|
| Gravações de todas as variantes | 201.401 |
| Gravações validadas de todas as variantes | 160.143 |
| Participantes agregados de todas as variantes | 3.895 |
| Gravações no split train (todas as variantes) | 23.448 |
| Gravações no split dev (todas as variantes) | 9.733 |
| Gravações no split test (todas as variantes) | 9.733 |
| Horas gravadas | 234,02 |
| Horas validadas | 186,08 |
| Gravações marcadas como pt-BR na distribuição de variantes | 89.482 |
| Gravações marcadas como pt-PT na distribuição de variantes | 3.428 |

**Limite importante:** o manifesto publica os totais por split e por variante separadamente. Ele não informa a interseção `pt-BR × train/dev/test`. Portanto, não podemos dizer que as 23.448 gravações de treino são brasileiras. O número exato de sentenças PT-BR úteis para treino só será conhecido após filtrar os TSVs do pacote específico.

## Spontaneous Speech 6.0 — pt-BR

O pt-BR estreou no Spontaneous Speech neste lançamento. O manifesto `sps-corpus-6.0-2026-12-04.json` (mesmo commit; blob Git `aff7ab8ac04e87be155601d8ae9b0b08b529861f`) informa:

- 22 gravações;
- 7 transcrições validadas;
- 15 gravações sem transcrição;
- nenhum clip atribuído a train, dev ou test;
- 0,07 hora total e 0,01 hora validada.

Sete transcrições, sem partições definidas, não formam uma expansão conversacional significativa. Não importar para SFT nem tratar como diálogo multi-turn.


## Common Voice Scripted Speech 26.0 — Brazilian Portuguese (subconjunto curado MDC)

Além do corpus v28 completo em português, foi localizado um cartão exato no Mozilla Data Collective para um subconjunto brasileiro já separado por sotaque autodeclarado:

- Cartão: https://mozilladatacollective.com/datasets/cmruxo9ew00d3md07veethj6k
- Dataset ID: `cmruxo9ew00d3md07veethj6k`
- Release: 21/07/2026
- Licença declarada no cartão: CC0-1.0
- Pacote anunciado: `common-voice-scripted-speech-26-0-brazil-2e99282f.tar.gz`, 122,18 MB
- Divisão anunciada: 3.762 train, 862 dev e 427 test (5.051 clips).

O cartão descreve apenas áudio validado com pelo menos um voto positivo e nenhum voto negativo, filtrado por valores autodeclarados de sotaque brasileiro. O esquema inclui `client_id`, `path`, `sentence_id`, `sentence`, `sentence_domain`, votos e dados demográficos `age`, `gender`, `accents`; o processamento da BACH deve ignorar e descartar os campos de áudio, identificação e demografia.

**Bloqueio de proveniência:** o trecho de esquema apresentado no cartão não inclui uma referência bibliográfica por sentença. A orientação do Common Voice exige que os textos tenham origem em fontes de domínio público e sejam citados. O pacote curado não será promovido sem cruzar cada `sentence_id` com a tabela original de frases validadas e recuperar a fonte/citação da sentença. O cartão permite concluir que o subconjunto é CC0 e contém textos PT-BR, mas não resolve sozinho a proveniência individual necessária para a política do projeto.

O candidato foi adicionado ao catálogo com `training_permission=false`, `commercial_use_allowed=false` e `legal_reviewed=false`. Nenhum pacote foi baixado nem transcrição foi incorporada.

## Política para o Scripted Speech

A documentação Mozilla informa que os datasets de idioma Common Voice são CC0-1.0 e que os arquivos são obtidos exclusivamente pelo Mozilla Data Collective. Ainda assim, o cartão exato da versão/locale precisa ser verificado antes de liberar o uso. A comunidade também exige que as sentenças sejam de domínio público e citadas.

O auditor local `scripts/auditar_common_voice_ptbr.py` foi criado para processar uma cópia obtida legitimamente no MDC. Ele:

1. Lê somente `train.tsv`, `dev.tsv`, `test.tsv`, `reported.tsv` e `validated_sentences.tsv`.
2. Filtra `locale=pt`, `variant=pt-BR` e transcrições com pelo menos dois votos positivos e mais votos positivos que negativos.
3. Exclui registros sinalizados em `reported.tsv`, texto com possíveis contatos/identificadores e texto duplicado entre splits.
4. Mantém train, validation e test separados; preserva sentence_id, domínio, fonte e hashes.
5. Não copia áudio, client_id, path, idade, gênero ou accents.
6. Marca tudo como candidato pendente: `training_permission=false`, `commercial_use_allowed=false`, `legal_reviewed=false`.

A saída do script é somente local. Não deve ser commitada ao repositório, publicada ou compartilhada como espelho do Common Voice. A proibição Mozilla de identificar falantes deve ser respeitada; não tentamos reconstruir ou correlacionar identidades.

## Próximas condições

- Obter o URL exato do cartão no MDC e verificar a licença CC0-1.0 e as restrições do pacote baixado.
- Baixar o pacote oficial por acesso legítimo e registrar hash do arquivo/TSVs.
- Executar o auditor localmente e revisar fonte, privacidade, duplicações e contagens reais de pt-BR por split.
- Calcular o orçamento em BPE v2 apenas sobre o split train resultante.
- Não adicionar qualquer texto ao corpus ativo nem iniciar pré-treino até a revisão humana e o preflight passarem.

**Estado:** código e testes de auditoria preparados; nenhum texto Common Voice foi baixado, nenhuma permissão de treinamento foi concedida, nenhum treino/SFT foi iniciado e nenhum checkpoint foi alterado.

## Referências oficiais

- Mozilla Common Voice datasets: https://common-voice.github.io/common-voice-docs/en/datasets/
- Scripted Speech 28.0 changelog: https://github.com/common-voice/cv-dataset/blob/main/datasets/scripted-speech/CHANGELOG.md
- Manifesto Scripted Speech 28.0: https://github.com/common-voice/cv-dataset/blob/815421ee66e21d5f7a7e304329316c116721b4e2/datasets/scripted-speech/cv-corpus-28.0-2026-12-04.json
- Manifesto Spontaneous Speech 6.0: https://github.com/common-voice/cv-dataset/blob/815421ee66e21d5f7a7e304329316c116721b4e2/datasets/spontaneous-speech/sps-corpus-6.0-2026-12-04.json
- Anúncio do lançamento: https://discourse.mozilla.org/t/common-voice-scripted-speech-v28-0-and-spontaneous-speech-v6-0-released/150781
