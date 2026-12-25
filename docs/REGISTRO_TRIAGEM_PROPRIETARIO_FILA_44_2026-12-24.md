# Registro de triagem inicial — fila de 44 documentos

**Data do registro:** 2026-12-24  
**Escopo:** registrar somente o estado conhecido da consulta inicial à fila. Este documento não é parecer de direitos, aprovação editorial ou autorização de treinamento.

## Declaração do proprietário

Na conversa de 2026-12-24, o proprietário esclareceu que apenas consultou a fila/documentos no repositório e não preencheu nem realizou pareceres formais. Portanto, nenhuma revisão humana independente foi concluída por essa consulta.

## Estado da fila consultada

O manifesto `data/independent_reviews/queue-44-documents-132-slots-2026-12-25.json` declara:

- 44 documentos-alvo;
- três funções por documento: `content_review`, `independent_rights_review` e `commercial_review`;
- 132 slots de revisão;
- 0 slots concluídos e 132 pendentes;
- exigência de três revisores distintos por documento, independentes do proprietário;
- hash SHA-256 do documento efetivamente revisado, decisão, data, evidência e declaração de independência obrigatórios;
- permissões de treinamento, uso comercial e distribuição de checkpoints mantidas como `false`;
- pré-treino e SFT não iniciados; checkpoints não modificados.

A consulta ao manifesto não equivale a examinar o conteúdo dos 44 documentos, verificar seus direitos ou completar os pareceres.

## Inconsistência de artefato encontrada

O manifesto aponta para `bach-review-queue-44-documents-132-slots.csv` e declara 132 linhas, 44 documentos e SHA-256 `8284a5249688a0d499f589fbdde5130f01881739cf82bbae9288603df185ad15`. Na verificação da árvore `main`, esse caminho não foi localizado. A fila suplementar de cinco fontes existe em `data/gutenberg_candidates/fila_revisao_independente_complementar_5_fontes_2026-12-24.csv`, mas contém somente 15 slots dessas cinco fontes; ela não substitui a planilha combinada de 132 slots.

Antes de distribuir a fila combinada, é necessário localizar ou reconstruir esse CSV a partir dos manifestos e validar seu SHA-256 contra o manifesto. Não alterar o hash declarado até que a origem e o conteúdo sejam reconciliados.

## Próximas ações seguras

1. Localizar os manifestos de origem e reconstruir, se necessário, a planilha de 132 slots sem preencher campos de parecer.
2. Validar que existem exatamente 44 documentos únicos e três funções por documento.
3. Conferir hashes de origem e hashes de revisão esperados sem declarar direitos aprovados.
4. Manter os 132 slots pendentes até que revisores humanos independentes forneçam decisões e evidências verificáveis.
5. Manter o preflight bloqueado e não iniciar treinamento enquanto os gates de direitos, diversidade e escala não forem aprovados.

**Resultado deste registro:** triagem documental inicial registrada; 0 pareceres concluídos; 132 slots continuam pendentes. Nenhuma autorização de treinamento foi concedida.
