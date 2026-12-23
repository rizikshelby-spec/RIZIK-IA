# Auditoria de independência das aprovações de direitos — corpus-base BACH
**Data:** 23/12/2026  
**Corpus examinado:** artifact `bach-approved-pretraining-corpus-candidate`, rerun `51275665607`, artifact `17638667124`.  
**Resultado:** bloqueio adicional sob o requisito de revisão humana independente.

## Escopo

A preparação foi conferida em modo somente leitura. O artefato contém 23 fontes: 12 obras Gutenberg e 11 atos legislativos federais do Portal da Legislação. As flags `training_permission`, `commercial_use_allowed` e `legal_reviewed` no manifesto refletem o processo interno anterior; elas não demonstram, por si só, uma revisão jurídica independente.

## Achados por trilha

### 12 obras Gutenberg

- O registro `rights_registry_record.reviewer` identifica `project_owner_confirmed` em todas as 12 obras.
- O campo `review_scope_note` declara expressamente que a revisão não é parecer jurídico externo nem revisão independente por três revisores.
- Não há campos estruturados `independent_legal_reviewer`, `independent_rights_review` ou referência de decisão emitida por revisor externo/independente.
- O registro anterior valida uma decisão do proprietário item a item, mas não satisfaz o requisito mais rigoroso de aprovação humana independente agora solicitado.

### 11 atos oficiais

- A proveniência aponta para o Portal da Legislação do Planalto e o status está marcado como `official_legislative_text_verified`.
- O manifesto não contém identidade pseudonimizada de revisor independente, data de revisão independente ou referência de decisão separada.
- A origem oficial é uma evidência forte de autenticidade da fonte, mas não substitui a aprovação humana independente exigida pelo novo gate do projeto.

## Conclusão

| Grupo | Itens | Revisão independente registrada |
|---|---:|---:|
| Obras Gutenberg | 12 | 0 |
| Atos oficiais | 11 | 0 |
| **Total** | **23** | **0** |

**Nenhum dos 23 registros possui evidência estruturada de aprovação independente de direitos no artefato verificado.** Isso não invalida automaticamente as licenças ou a análise anterior, mas significa que o novo requisito do projeto ainda não está atendido.

## Registro necessário para desbloquear

Para cada fonte/obra/edição:
1. revisor de direitos independente do proprietário e do revisor de conteúdo;
2. data, decisão, justificativa e referência documental verificável;
3. jurisdição e fundamento de direitos por obra/edição;
4. revisão de tradução, notas, prefácios, ilustrações, citações, compilação e demais materiais de terceiros;
5. aprovação explícita do escopo de treinamento generativo, uso comercial, adaptação e distribuição de checkpoint;
6. revisor comercial separado do revisor jurídico, quando o uso comercial e a distribuição de pesos exigirem decisão distinta.

Para os atos oficiais, registrar também a revisão independente da proveniência e da elegibilidade de reutilização do texto específico, sem modificar o conteúdo legal.

Não preencha os campos com `project_owner_confirmed`, com automação ou com pseudônimos inventados. A decisão precisa vir de uma pessoa revisora real, com evidência guardada em local privado.

## Estado

- revisão interna anterior: permanece no manifesto histórico;
- aprovações independentes registradas: 0/23;
- corpus ativo e hashes: inalterados;
- treino/SFT: não iniciado;
- pesos/checkpoints: preservados;
- preflight sob o requisito independente: **BLOCKED**.

Este relatório é uma auditoria de presença/ausência de evidências, não um parecer jurídico.
