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

## Reconstrução da planilha combinada

A planilha combinada foi reconstruída na branch deste PR em `data/independent_reviews/bach-review-queue-44-documents-132-slots.csv`, com 132 linhas de revisão para 44 documentos únicos. SHA-256 atual do CSV após a fixação dos hashes oficiais: `1db57cb6929ef6d2b752a5c1e8d51cde983cd8c8690d0386c61ab75caec164e3`. O manifesto foi atualizado para apontar para este caminho e hash.

A reconstrução combina 12 obras do manifesto Gutenberg do corpus-base, 11 atos do manifesto oficial, 14 candidatos Gutenberg em quarentena, cinco fontes suplementares e dois arquivos upstream OASST com hashes fixados.

**Captura concluída:** o workflow GitHub Actions `51708080571` obteve os bytes exatos do corpo HTTP das 11 URLs oficiais do Planalto, antes da decodificação, e calculou um SHA-256 individual para cada ato. Os 11 hashes foram fixados no manifesto oficial e nos 33 slots correspondentes da planilha. O relatório verificável foi preservado no artefato `bach-official-act-source-hashes` (ID `17817193333`, digest do ZIP `47905feb8f8a6689a6ee191f978bd6b8d08345c2aa545d9e5368afcb26f68bcd`). A captura de hash identifica a versão a revisar; não constitui parecer nem autorização.

A fila suplementar de cinco fontes continua preservada separadamente como proveniência; ela não foi confundida com a planilha combinada.

## Próximas ações seguras

1. Executar e aprovar os testes automatizados da planilha atualizada, incluindo o hash exato do CSV e os 33 vínculos de hash dos atos oficiais.
2. Obter três pareceres humanos independentes por documento, com evidências e hashes do material efetivamente revisado.
3. Conferir os pareceres sem inferir autorização a partir da captura de hash ou de flags legadas.
4. Manter os 132 slots pendentes até que revisores humanos independentes forneçam decisões e evidências verificáveis.
5. Manter o preflight bloqueado e não iniciar treinamento enquanto os gates de direitos, diversidade e escala não forem aprovados.

**Resultado deste registro:** triagem documental inicial registrada; 0 pareceres concluídos; 132 slots continuam pendentes. Nenhuma autorização de treinamento foi concedida.
