# Triagem de metadados da taxonomia Carolina Wiki PT-BR — 21/12/2026

## Execução

- Workflow: Triar metadados de licença Carolina Wiki PT-BR (sem exportar textos)
- Run: https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/50887744145
- Dataset: `carolina-c4ai/corpus-carolina`, versão `2.0.1 (Bea)`
- Revisão resolvida: `55e63a519393c70a48dcfa14a558499c6bb0583b`
- Taxonomia: `wik`
- Arquivo processado: `corpus/wikis/pt-BR/WIKa.xml.gz`
- Registros lidos: 1.088
- Documentos aceitos: 0
- Motivo de rejeição: `missing_source_license` em 1.088 registros
- Nós de licença dentro de `biblFull`: 0 no diagnóstico amostrado
- Texto original exportado no artefato: não
- Permissão de treino/comercial/revisão jurídica: todas falsas

## Decisão

**Não usar a taxonomia Wiki deste lote para treinamento.** Nenhum dos 1.088 documentos amostrados declarou licença no metadado de origem `biblFull`. A licença geral do cabeçalho do Carolina não autoriza automaticamente cada texto original; o importador rejeitou corretamente todos os registros e preservou apenas metadados de revisão.

O primeiro bloco não sustenta ampliar o processamento de toda a taxonomia Wiki para treino. Só valeria continuar se surgir uma versão com metadados de licença/autorização por texto original.

## Próximo passo seguro

Manter o artefato público apenas como evidência agregada de revisão. Não exportar o texto integral, não alterar `corpus/` ativo, não iniciar pré-treinamento/SFT e não modificar checkpoints.
