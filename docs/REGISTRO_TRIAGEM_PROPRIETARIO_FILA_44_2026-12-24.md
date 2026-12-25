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

A planilha combinada foi reconstruída na branch deste PR em `data/independent_reviews/bach-review-queue-44-documents-132-slots.csv`, com 132 linhas de revisão para 44 documentos únicos. SHA-256 calculado do CSV: `7aa85fe0458e0dd0ce3cafbf0f767aec4d29e72770546b104d20c311815459c4`. O manifesto foi atualizado para apontar para este caminho e hash.

A reconstrução combina 12 obras do manifesto Gutenberg do corpus-base, 11 atos do manifesto oficial, 14 candidatos Gutenberg em quarentena, cinco fontes suplementares e dois arquivos upstream OASST com hashes fixados.

**Limitação importante:** o manifesto de legislação oficial não contém hashes SHA-256 individuais dos 11 textos. Esses 33 slots foram criados, mas estão marcados `pending_source_hash_capture`; nenhum revisor deve emitir parecer antes de capturar e fixar o hash dos bytes oficiais exatos. Os outros 33 documentos têm hash de revisão esperado registrado.

A fila suplementar de cinco fontes continua preservada separadamente como proveniência; ela não foi confundida com a planilha combinada.

## Próximas ações seguras

1. Capturar e fixar SHA-256 dos bytes oficiais exatos dos 11 atos normativos.
2. Validar automaticamente a planilha de 132 slots, a contagem de 44 documentos e as três funções por documento.
3. Conferir hashes e evidências sem declarar direitos aprovados.
4. Manter os 132 slots pendentes até que revisores humanos independentes forneçam decisões e evidências verificáveis.
5. Manter o preflight bloqueado e não iniciar treinamento enquanto os gates de direitos, diversidade e escala não forem aprovados.

**Resultado deste registro:** triagem documental inicial registrada; 0 pareceres concluídos; 132 slots continuam pendentes. Nenhuma autorização de treinamento foi concedida.
