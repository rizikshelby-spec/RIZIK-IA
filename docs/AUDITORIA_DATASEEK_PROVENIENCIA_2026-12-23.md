# Auditoria de proveniência — Dataseek PT-BR Public-Domain Books
**Execução:** 23/12/2026  
**Fonte:** `dataseek/ptbr-books-publicos`  
**Revisão imutável:** `433f79a19c1304eb8155bb9331bf725f9f109c17`  
**Workflow:** `51271311781`  
**Artefato:** `bach-dataseek-ptbr-books-metadata-audit` (`17635973661`)  
**SHA-256 do ZIP do relatório:** `4700dedd9609caf29692da379aafdc1b96cbe02a23df88825b8526e6ebb9eaad`  
**Resultado:** `completed_with_blockers`. Execução técnica concluída; conjunto **não aprovado**.

## Escopo e integridade observada

A auditoria percorreu todos os registros em streaming e persistiu somente metadados, contagens e hashes. Nenhum texto integral foi gravado no artefato.

| Métrica | Resultado observado |
|---|---:|
| Linhas | 28.245 |
| PDFs/nome de arquivo únicos | 1.303 |
| Caracteres declarados | 355.905.094 |
| Caracteres observados | 355.905.094 |
| Divergência `n_chars` | 0 |
| IDs de linha únicos | 28.245 |
| Linhas sem nome de arquivo | 0 |
| Estimativa por caracteres/4,5 | 79.090.021 tokens (não contagem BPE) |

Os totais de linhas e caracteres correspondem ao cartão do dataset. Isso verifica integridade estrutural do snapshot examinado, não direitos de cada obra ou qualidade editorial dos textos.

## Bloqueios de proveniência e direitos

O schema efetivo expõe apenas:
`book_type`, `filename`, `id`, `n_chars`, `text`, `timestamp`.

Não existem colunas por item para:
- autor;
- título;
- edição;
- licença;
- URL de evidência de direitos;
- URL/identificador de proveniência (`doc_id`, `source`, `url`).

O nome do PDF não é evidência suficiente de autoria, origem, edição ou licença. A indicação CC0 do cartão do agregador não prova a cadeia de direitos de cada PDF, suas traduções, prefácios, notas, imagens ou contribuições de terceiros. Todos os 1.303 arquivos permanecem em quarentena, sem `training_permission`, `commercial_use_allowed` ou `legal_reviewed`.

## Sinais de PII e duplicação

A triagem automática por expressões regulares encontrou:
- 1 linha com padrão possível de CPF;
- 1 linha com padrão possível de CNPJ;
- 4.613 linhas com padrão possível de telefone;
- 577 arquivos com ao menos um sinal.

Esses valores são alertas, não identificação confirmada de PII. Não houve revisão NER/contextual nem revisão humana de cada ocorrência. Uma expressão regular limpa tampouco comprova ausência de dados pessoais.

Na auditoria de fragmentos, 781 hashes SHA-256 distintos aparecem repetidos. São repetições exatas de chunks; não equivalem necessariamente a 781 pares de livros duplicados completos. Exigem rastreamento de origem e deduplicação/agrupamento antes de qualquer eventual importação.

## Próximas condições para reabrir a análise

Para cada PDF, antes de aprovar:
1. mapear o nome original para o documento-fonte e catálogo/URL original;
2. identificar autor, título, edição, tradutor, editora e contribuições de terceiros;
3. guardar evidência jurídica independente e escopo da licença incluindo adaptação, treinamento comercial e distribuição de checkpoints derivados;
4. conferir a versão exata e o hash do arquivo-fonte e da transcrição limpa;
5. revisar front matter, notas, prefácios, imagens, legendas, citações e possíveis restrições editoriais;
6. revisar manualmente os 577 arquivos sinalizados, além de verificar texto sensível em contexto;
7. deduplicar chunks repetidos e agrupar famílias por obra/edição/origem antes de criar splits;
8. criar manifestação humana independente, assinada e por item, sem inferir permissões do cartão do dataset.

O volume do conjunto ou a declaração CC0 de seu agregador não substituem esses elementos. Se o mapeamento e a cadeia de direitos não puderem ser comprovados, o item deve ser excluído permanentemente da candidatura.

## Estado de segurança

- texto integral persistido no relatório: não;
- corpus ativo modificado: não;
- itens autorizados: 0;
- treinamento iniciado: não;
- SFT iniciado: não;
- pesos/checkpoints alterados: não;
- publicação/aprovação alterada: não.

**Conclusão:** a auditoria de metadados é completa para esta revisão imutável e encontrou blockers estruturais/legais em todos os itens. Nenhum dos 1.303 arquivos deve ser incorporado ao corpus ativo ou usado em treinamento neste estado.

## Reexecução e baseline de CI

A auditoria somente-metadados foi repetida no run `51273149398`, artifact `17637811553`, e terminou com sucesso técnico, mantendo `status=completed_with_blockers` e os mesmos blockers de proveniência, direitos, PII e fragmentos duplicados. Nenhum dado foi promovido. A validação geral do `main` após corrigir `compareFractions` passou no run `51273624221`; a validação desta PR (`51273149320`) é anterior à correção e requer uma nova execução baseada no `main` atualizado.
