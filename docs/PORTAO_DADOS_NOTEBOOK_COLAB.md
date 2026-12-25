# Portão de dados do notebook Colab da BACH

Data: 25 de dezembro de 2026.
Estado: especificação obrigatória para qualquer notebook de treino com placa de vídeo.
Sem merge. Nenhum parecer independente é inventado neste documento.

## Alinhamento vigente

Histórico de revisão independente, que continua verdade:
44 documentos, 132 slots de revisão, 0 pareceres concluídos.
Nenhum documento foi aprovado por revisão independente.
Aceite para revisar não é aprovação.

Decisão atual do proprietário, Rizik, em 25 de dezembro de 2026: caminho solo.
Só entra no treino fonte com licença clara verificável, registrada em manifesto
com fonte, licença, obrigação e hash SHA-256.
Licença apenas declarada, sem registro verificável, não vira autorização presumida.
Verificação do proprietário com apoio de IA nunca é apresentada como revisão
independente.

## Regra do portão, automática no notebook

Antes de treinar, o notebook confere cada fonte do manifesto.
Fonte entra somente se todas as condições forem verdadeiras:

1. Licença clara e verificável registrada: domínio público no Brasil com base
   objetiva, ato oficial, CC BY-SA 4.0 ou Apache-2.0 confirmada.
2. Obrigação da licença registrada e cumprível: atribuição, mesma licença no
   texto adaptado redistribuído ou aviso Apache-2.0 mantido.
3. Hash SHA-256 do arquivo confere com o manifesto.
4. Fonte fora de quarentena e sem reprovação de qualidade registrada.
5. Uso registrado: pré-treino, conversa SFT ou conhecimento com fonte.

Se qualquer condição falhar, a fonte é bloqueada automaticamente, o motivo é
registrado no relatório da rodada e o treino segue só com as fontes liberadas.
Bloqueio de uma fonte não apaga histórico nem libera as outras por presunção.

## Fontes liberadas no manifesto solo atual

Manifesto conferido: `data/manifesto-solo-dados.json` da rodada de escala,
campo `revisao_independente: false`, caminho solo.

Liberadas para o notebook, com licença e hash:

- wikipedia-pt, CC BY-SA 4.0, pré-treino e conhecimento com fonte.
  Obrigação: atribuir à Wikipédia e aos contribuidores; redistribuir texto
  adaptado sob a mesma licença.
  SHA-256: 4e1906199a05fd0b665726b14a13ce40be4825a166cb750508a2a22814794d65
- gigaverbo-v3-sft-general, Apache-2.0, conversa SFT, só respostas curtas
  auditadas contra repetição.
  Obrigação: manter aviso Apache-2.0; dado sintético com origem registrada.
  SHA-256: 69151aa975ac50fb456e1c7cf60209b05fa6cdd32608b7422c992c6861823dcb
- gigaverbo-v3-sft-instruct, Apache-2.0, conversa SFT, só respostas curtas
  auditadas contra repetição.
  Obrigação: manter aviso Apache-2.0; dado sintético com origem registrada.
  SHA-256: 4e2dc2b189f7ecbbc1a4b792a5a904616a53c2b31d72b61939f3500049f243ce
- dialogos-originais-ptbr, Apache-2.0 confirmada pelo proprietário Rizik em
  25 de dezembro de 2026 e registrada nos pull requests 345 e 337, conversa SFT.
  Obrigação: manter aviso Apache-2.0; origem gerada por IA a pedido do
  proprietário para a BACH registrada.
  SHA-256 do arquivo processado de SFT:
  bf1b5031067837452e329307a9b012405abca087bb05e2b650f017c0a86239f4
  SHA-256 do arquivo original do pull request 345:
  fc549856301fc1de6d72202108a6a8a286e62db2c5de30c81c729a8fd4458e24
  Os dois hashes são de arquivos diferentes e os dois ficam registrados.

Corpus histórico de 44 documentos, manifesto solo de 44:
39 liberados no caminho solo somente com o texto exato conferido por hash,
sendo 28 obras Gutenberg de autor morto há mais de 70 anos, domínio público
no Brasil, e 11 atos oficiais, Lei 9.610 de 1998, artigo 8.
Isso não é revisão independente e não pode ser descrito como tal.
Texto diferente do hash registrado não entra como se fosse o mesmo documento.

## Fontes bloqueadas, e por quê

Bloqueadas por qualidade, mesmo com licença Apache-2.0 registrada, até nova
auditoria contra repetição e resposta robótica aprovar:

- gigaverbo-v3-sft-system
  SHA-256: cc8b12b9410939a57c26cb9846079b718d7d36d4fa0df8cee158bf7ef722a6a9
- gigaverbo-v3-sft-rewriting
  SHA-256: a2c6fa773d086889cda2e96e148a8f99bf4a6ba56917588412e0f10889131ad6
- gigaverbo-v3-sft-summarization
  SHA-256: 136a8ca038f79cf62d524a3d8d6e4d9deef8b8bae3a7fc24bffd4393b5894a46
- gigaverbo-v3-sft-translation
  SHA-256: 3547fb2714bd23bdb692f26a109b8ca221cc1838790e2ea80dfe5d41402691e3

Bloqueadas aguardando snapshot com texto exato e hash próprio:

- PG-68541, O Atheneu, Raul Pompéia.
  Hash esperado registrado: 9e8c1f95a7736ddd2bb47590c348e19d09366cc8753366ee787e55689096cd51
- PG-68635, Innocencia, Visconde de Taunay.
  Hash esperado registrado: 4f663ce46e0d0ca1c8ac84bbbf8dfa38c049cac2bc7ac7ac3450215550dc7ed3
- PG-38496, Ubirajara, José Martiniano de Alencar.
  Hash esperado registrado: c850a9839a208451070d007292e4384a8bc7b19dd5db953f8f684825adc949a5

Bloqueadas condicionais, só entram após filtro de privacidade e qualidade
registrado em manifesto:

- OPENASSISTANT-OASST1-PTBR, Apache-2.0.
  SHA-256: 286a6e9a5a413b3272ae9c0b5a20d327983dea1c24342ae28cb244a6da65185c
- OPENASSISTANT-OASST2-PTBR, Apache-2.0.
  SHA-256: a9f240c4c77aa1378364f70d37e753c07ba284e247b019d700e1947a0e5da751

Bloqueadas em quarentena ou reprovadas:

- 2.000 pares do pull request 349: reprovados pelo próprio autor por
  repetição, gramática quebrada e conselho genérico. Não treinar.
- 300 diálogos multi-turno do pull request 346: padronizados demais,
  quarentena ativa. Não treinar até conferência de naturalidade aprovar.
- Qualquer fonte não comercial, sem licença clara, de origem duvidosa ou
  com hash divergente do manifesto. Não treinar.

## Avaliação e casos protegidos

- Avaliação de 200 perguntas do pull request 346: só medir, nunca treinar,
  nunca usar em busca de conhecimento, embeddings ou exemplos.
  SHA-256: 379889f4aaecd41c2e816517e9e8b779307a275d2a0bb1899d40162b035035db
- 31 casos congelados: fora de treino, busca, embeddings, exemplos e de
  qualquer avaliação fora das condições oficiais do projeto.

## Obrigações do notebook

1. Ler o manifesto e aplicar o portão antes de qualquer passo de treino.
2. Registrar no relatório: fontes liberadas, fontes bloqueadas e motivo.
3. Checkpoint retomável, com retomada testada.
4. Comparação de tensores antes e depois do treinamento, provando
   atualização real de pesos.
5. Perda de validação, avaliação nas 200 só para medir e exemplos reais
   de conversa, bons e ruins, sem mensagem pronta escondendo o estado.
6. Nenhuma API externa como cérebro da BACH. O Transformer treinado é o
   da própria BACH.
7. Pesos só são apresentados como aprovados com evidência de treino e
   avaliação. Sem evidência, ficam como experimento não aprovado.
