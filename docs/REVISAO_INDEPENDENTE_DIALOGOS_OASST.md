# Revisão humana independente dos diálogos OASST PT-BR

**Estado atual: pendente.** O manifesto mantém três revisões vazias para OASST1 e OASST2. A autorização explícita do proprietário e a licença Apache-2.0 registrada não substituem estas revisões.

## Escopo de cada revisão

Cada fonte é um arquivo de distribuição imutável, identificado por repositório, revisão, nome do arquivo e SHA-256 do arquivo compactado. O campo `reviewed_document_sha256` e o `document_sha256` de cada revisão precisam corresponder exatamente a `dataset_file_sha256`. Qualquer troca de arquivo, revisão ou SHA exige nova rodada de revisões.

1. **Conteúdo e integridade:** confirmar origem humana, versão/revisão, condições de moderação, trilha de proveniência, reconstrução correta das árvores de conversa, ausência de conteúdo sintético no conjunto aprovado, tratamento de PII/dados pessoais e materiais de terceiros. Registrar as limitações do filtro automático; ele não equivale a revisão humana linha a linha.
2. **Direitos no Brasil:** conferir a licença efetiva da revisão e do arquivo, titularidade/contribuições, compatibilidade com processamento, treinamento, adaptações e armazenamento de checkpoints no Brasil; identificar exceções e restrições. A licença do repositório não substitui a análise de conteúdo de terceiros contido nas mensagens.
3. **Uso comercial e distribuição:** confirmar separadamente o uso em treinamento de modelo, uso comercial do modelo e distribuição de checkpoints/pesos; verificar obrigações de atribuição, avisos e disponibilização de licença.

## Independência e evidência

- São necessárias três pessoas distintas, uma por função, independentes do proprietário do projeto.
- Cada revisor deve usar pseudônimo estável, informar data ISO (AAAA-MM-DD), decisão `approved`, referência verificável da evidência e declarar `independent_from_project_owner: true`.
- A revisão deve declarar o SHA-256 completo do arquivo exato revisado. Não aceitar hash apenas da página do dataset, do texto extraído, de outra revisão ou de um arquivo substituto.
- Decisões condicionais, ausência de evidência, conflito de interesses, dúvidas sobre terceiros ou restrições comerciais mantêm a fonte bloqueada.
- Não copiar a aprovação do proprietário, não reutilizar uma mesma pessoa em funções diferentes e não completar campos por inferência.

## Resultado operacional

O importador pode preparar uma cópia candidata em quarentena e relatar contagens, filtros e hashes. Isso **não** autoriza treinamento. `treinar_conversas.py` deve recusar a fonte enquanto faltar qualquer revisão independente ou houver divergência de SHA. O SFT também permanece bloqueado até o preflight do modelo-base passar e até o mínimo de 500 conversas de treino, 500.000 tokens-alvo assistant, 25 conversas de validação, 25 de teste, cinco categorias e duas fontes ser atingido sem vazamento de famílias.

Os 31 casos congelados não são dados de treinamento, exemplos de RAG, material de ajuste, nem fonte para criação de respostas. Eles permanecem somente na avaliação independente final; a única comparação permitida durante o preflight é detecção de colisão literal para bloquear vazamento.
