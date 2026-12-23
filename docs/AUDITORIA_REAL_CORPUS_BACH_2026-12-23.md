# Auditoria real do corpus pré-treino autorizado da BACH
**Data:** 23/12/2026  
**Status:** `completed_with_blockers` — preflight não aprovado.

## Execução e proveniência

- Workflow: auditoria real de escala e diversidade.
- Execução original: run `51268357913`.
- Reexecução do job de auditoria: concluída com sucesso técnico.
- Artefato original do corpus candidato: run `50955381869`, artifact `17503648068`.
- SHA-256 do ZIP de origem: `866ce9733b97e4f00cce4be680e84012b600f47f653d403db43f027d4f0520d8`.
- SHA-256 do manifesto original: `9a90da4d2cd989e11ffaf8cef4225c88caede6b93b1c04418a6dd5670cb14c93`.
- Artefato desta reexecução: `bach-real-corpus-scale-diversity-audit`, ID `17637722567`; ZIP SHA-256 `2a1094c55027e555b9c9a28cb7c78c7596422511a607e0fd5bf6c173c365c3e2`.
- Tokenizer alinhado: byte-BPE v2, vocabulário 2.048, EOS 2.047.

A auditoria foi somente leitura. Usou o artefato imutável do corpus candidato efetivamente autorizado que já compõe a base; nenhuma das obras ainda em quarentena foi importada.

## Composição do corpus medido

| Partição | Documentos | Caracteres |
|---|---:|---:|
| Treino | 19 | 5.220.591 |
| Validação | 2 | 369.822 |
| Teste | 2 | 306.900 |
| **Total** | **23** | **5.897.313** |

Fontes: 12 obras Gutenberg previamente aprovadas no corpus e 11 atos normativos oficiais. A Lei 11.340/2006 continua explicitamente excluída.

Não foram encontrados arquivos de texto completos duplicados no pacote medido. Isso não substitui a auditoria de proveniência ou a análise de duplicação semântica.

## Gates do modelo grande

| Métrica | Resultado | Gate | Decisão |
|---|---:|---:|---|
| Tokens BPE de treino | 1.676.586 | 44.305.920 | FAIL |
| Tokens/parâmetro | 0,756823 | 20,0 | FAIL |
| Autores literários distintos no treino | 2 | mínimo 4 | FAIL |
| Participação do autor dominante | 88,2578% | máximo 50% | FAIL |
| Autor inédito na validação | nenhum | pelo menos um | FAIL |
| Autor inédito no teste | nenhum | pelo menos um | FAIL |
| Arquivos integralmente duplicados | 0 | 0 | PASS |

Déficit de escala do modelo grande: **42.629.334 tokens BPE** para atingir o piso operacional configurado, sem contar dados de validação/teste.

## Gates do modelo compacto

O modelo compacto de 68.928 parâmetros alcança 24,323729 tokens/parâmetro e passa somente o gate de escala. Continua bloqueado por:
- apenas duas autorias literárias no treino;
- Machado de Assis concentrando 88,2578% do texto literário;
- nenhuma autoria literária inédita em validação;
- nenhuma autoria literária inédita em teste.

Reduzir o tamanho do modelo, portanto, não resolve a falta de diversidade ou de generalização por autoria.

## Próximas condições

1. Obter revisão independente por obra/edição e liberar exclusivamente as obras que tenham direitos e integridade demonstrados.
2. Criar splits por famílias/obras inteiras; manter autores inéditos em validação e teste.
3. Recontar BPE v2 sobre os arquivos realmente aprovados, com hashes preservados.
4. Expandir a base com diversidade suficiente para satisfazer escala, concentração e autores inéditos simultaneamente.
5. Reexecutar esta auditoria até que todos os bloqueios estejam zerados.

## Estado de segurança

- preflight: bloqueado;
- treino prévio novo: não iniciado;
- SFT: não iniciado;
- pesos/checkpoints: não modificados;
- checkpoint histórico: preservado;
- 31 casos congelados: não usados nem modificados;
- publicação: não aprovada.

**Decisão:** nenhum modelo, grande ou compacto, está liberado para novo treinamento ou promoção com este corpus. A auditoria terminou com sucesso técnico, mas todos os gates de escala/diversidade que falharam continuam bloqueando o preflight.
