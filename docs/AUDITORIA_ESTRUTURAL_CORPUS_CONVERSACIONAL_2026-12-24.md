# Auditoria estrutural do corpus conversacional — 24/12/2026

## Escopo e snapshot

Auditoria estrutural de leitura, sem executar treinamento e sem reutilizar o conteúdo como exemplo de treinamento.

- Arquivo: `corpus_conversas/conversas.jsonl`
- Git blob SHA do arquivo: `63606bea764165039031f1b3ac873f6671ad8ad5`
- Manifesto: `corpus_conversas/fontes.json`
- Git blob SHA do manifesto: `2f34368f15d6277571836a54f6b8cbe5b7645d9c`
- Snapshot da branch auditada: commit `6a46bd271d42b69ade5f8a16d24f4eac165cdc87`

Os identificadores acima são Git blob SHAs, não hashes SHA-256 do conteúdo.

## Resultados estruturais

| Verificação | Resultado |
|---|---:|
| Registros JSONL | 232 |
| Fontes declaradas usadas | 1 |
| IDs de fonte distintos | 1 |
| Perguntas/turnos user | 232 |
| Perguntas distintas após NFKC, casefold e normalização de espaços | 232 |
| Diálogos completos duplicados pela mesma normalização | 0 |
| Perguntas repetidas entre registros | 0 |
| Registros sem categoria | 232 |
| Registros sem famílias origin/authorship/task/structure | 232 |
| Registros no formato legado user/assistant | 232 |

A ausência de duplicatas não torna o lote elegível. O bloqueio abaixo é determinante.

## Direitos e proveniência declarados

A única fonte é `BACH-ORIGINAL-001`, com:

- licença: `AI-Generated-Original`;
- `training_permission=false`;
- `commercial_use_allowed=false`;
- `legal_reviewed=false`;
- nenhuma evidência de autorização independente registrada.

O próprio manifesto descreve o lote como produzido por IA nesta sessão e determina que ele não seja usado em pré-treinamento, SFT, embeddings, RAG ou avaliação independente.

## Decisão

**BLOQUEADO — não usar este lote para aprendizagem ou avaliação.**

1. Manter os 232 registros fora de pré-treinamento, SFT, embeddings, RAG e avaliação independente.
2. Não transformar metadados artificiais em alegações de autoria humana.
3. Substituir o lote somente por conversas humanas originais com consentimento e permissões documentadas para os usos pretendidos.
4. Exigir categoria e famílias de proveniência verificáveis antes de qualquer split.
5. Executar novamente auditorias de duplicação e isolamento sobre o snapshot exato que vier a ser autorizado.

Esta auditoria estrutural não constitui parecer jurídico nem revisão humana independente. Nenhum treinamento foi iniciado e nenhum checkpoint foi criado ou promovido por esta auditoria.
