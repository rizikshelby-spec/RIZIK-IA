# Auditoria do gate Gutenberg — revisão independente por hash

**Data:** 24/12/2026  
**Estado:** correção de código implementada; CI em validação. Nenhuma revisão humana foi criada pelo projeto.

## Achado

A inspeção do arquivo `data/gutenberg_approved/rights_registry.tsv` encontrou 12 linhas legadas com:

- `reviewer=project_owner_confirmed`;
- `training_permission=yes`, `commercial_use_permission=yes` e `checkpoint_distribution_permission=yes`;
- campos de revisão independente de conteúdo, direitos e comercial vazios.

O código anterior em `scripts/preparar_gutenberg_bach.py` verificava a confirmação do proprietário e as permissões legadas, mas não exigia nem validava os três blocos independentes. Os testes anteriores também tratavam os campos independentes vazios como estado esperado de um lote que passava pela validação. Isso era incompatível com a política atual do projeto e com o preflight de 23/12, que já registrava 69 revisões ausentes no corpus-base.

## Correção implementada

O preparador Gutenberg agora exige, por obra:

1. revisão de conteúdo/privacidade;
2. revisão de direitos na jurisdição brasileira;
3. revisão de uso comercial e distribuição de checkpoint.

Cada revisão precisa conter pseudônimo, decisão aprovada, data ISO, referência de evidência, declaração de independência, os campos de escopo aplicáveis e o SHA-256 idêntico ao texto limpo no manifesto. Os três pseudônimos precisam ser distintos. A confirmação do proprietário e a estimativa de domínio público não substituem esses registros.

A validação ocorre antes do download dos textos e antes da criação do corpus preparado. Os testes foram alterados para cobrir o bloqueio do registro legado sem revisões e o caso sintético de três revisões completas. Dados sintéticos de teste não são decisões reais e não autorizam fontes.

## Estado real do lote legado

As 12 linhas atuais do registro não têm revisões independentes preenchidas. Portanto, com o novo gate, o lote fica bloqueado até que revisores reais preencham e evidenciem os campos por hash exato. Nenhuma permissão foi inferida, nenhum revisor foi inventado e nenhum texto foi alterado.

A mudança não reescreve o histórico do checkpoint, não modifica pesos, tokenizer, corpus ativo ou holdouts. Ela impede que a preparação futura reutilize o registro legado como se fosse aprovação independente.

## CI

A primeira execução após a alteração do preparador falhou porque a suíte ainda esperava o comportamento antigo. Após atualizar os testes para exigir três revisões independentes, a execução `51643726347` de `Validar BACH Generative Core` terminou com sucesso. O workflow de preparação `51643907476` também terminou com sucesso operacional: o preflight identificou a ausência de revisão independente no registro legado e pulou download, preparação, combinação, medição e publicação de artefato. Isso é confirmação do bloqueio esperado, não aprovação do corpus. O workflow foi então ajustado para registrar qualquer `PermissionError` de autorização/revisão como estado bloqueado, em vez de tentar seguir com a preparação.

## Próximas condições

- Concluir a CI da correção e corrigir qualquer falha real de teste.
- Não preencher os campos de revisão com pseudônimos ou evidências fictícias.
- Obter três revisões humanas independentes por obra e por hash exato.
- Só depois revalidar o lote, a diversidade por autoria, a escala BPE e o preflight completo.
- Não iniciar treinamento enquanto qualquer gate estiver bloqueado.
