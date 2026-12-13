# Relatório de auditoria — benchmark BACHGPT ampliado

**Data:** 13/12/2026  
**Execução:** https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/49152981368  
**Artefato:** `bachgpt-candidate` (checkpoint ONNX, manifesto, tokenizer e `benchmark.json`).

## Resultado objetivo

| Indicador | Resultado |
|---|---:|
| Casos executados | 31 |
| Categorias | 18 |
| Verificações aprovadas | 6 de 83 |
| Taxa de verificações | 7,23% |
| Casos aprovados integralmente | 0 de 31 |
| Taxa de casos aprovados | 0% |
| Gate automático | **REPROVADO** |
| Publicação | **BLOQUEADA** |

O processo de avaliação executou com sucesso e produziu um artefato auditável. Isso não significa que o modelo foi aprovado. As respostas observadas são, em grande parte, texto incoerente, com fragmentos de palavras e números sem relação com as perguntas. Os 31 casos chegaram ao limite de 96 tokens. Há também uma limitação confirmada no gerador: o loop atual emite o número fixo de tokens solicitado e não implementa parada por token/sequência de fim; portanto, atingir 96 tokens não é, isoladamente, evidência de que o modelo tentou continuar.

## Diagnóstico técnico do candidato

- Parâmetros: **957.184**.
- Arquitetura: decoder-only, largura 128, 4 camadas, 4 cabeças.
- Vocabulário BPE: 1.024 tokens.
- Janela: 256 tokens.
- Pré-treinamento: 15 documentos, distribuídos em 11 treino, 2 validação e 2 teste; cerca de 2,84 MB no conjunto de treino.
- Fine-tuning conversacional: 232 conversas; 186 treino, 23 validação e 23 teste.
- Melhor loss de validação do fine-tuning: **4,215**.
- Loss no conjunto de teste conversacional: **4,039**.
- Perplexidade correspondente aproximada: 67,7 na validação e 56,8 no teste.

A exportação ONNX passou na verificação numérica contra PyTorch, inclusive no teste incremental de KV Cache. Isso comprova equivalência da exportação, não qualidade linguística.

## Interpretação

1. O modelo é pequeno demais para a tarefa geral pretendida: menos de um milhão de parâmetros, largura 128 e vocabulário de 1.024 tokens.
2. O corpus de pré-treino e o conjunto de conversas são insuficientes para ensinar português geral, matemática, ciências, programação e raciocínio robusto a esse modelo.
3. A perda de validação/teste continua alta e as gerações confirmam que o problema não é apenas o avaliador determinístico.
4. O benchmark atual chama diretamente o checkpoint PyTorch do BACHGPT. Ele mede a capacidade de geração do modelo sem a camada RAG/memória do sistema completo. A integração completa precisa de um segundo benchmark end-to-end; isso não altera a reprovação do modelo isolado.
5. O gerador ainda não tem uma condição de parada semântica confiável para encerrar respostas curtas; os 31 casos atingiram o teto de geração. Esse defeito deve ser corrigido, mas não explica sozinho a incoerência do texto.

## Decisão de segurança de publicação

Não publicar nem ativar este candidato como cérebro conversacional. `avaliacao/aprovacao.json` permanece com `approved: false`. A execução de publicação validou o bloqueio e pulou a etapa de publicação do modelo.

## Próximas correções obrigatórias

1. Expandir o corpus de pré-treino com fontes legalmente reutilizáveis, deduplicadas e separadas por documento entre treino/validação/teste. Medir tokens úteis por domínio; não promover os 30 candidatos pendentes de revisão humana.
2. Treinar e comparar variantes arquiteturais maiores, com vocabulário BPE ampliado e contexto progressivo. Fazer novo pré-treino completo quando tokenizer ou dimensões mudarem; não fingir que um checkpoint incompatível foi continuado.
3. Adicionar token explícito de fim de resposta e parada por sequência, com testes de geração curta e longa.
4. Repetir o benchmark isolado e adicionar benchmark end-to-end que execute o orquestrador real BACHGPT + RAG + memória, com evidências e fontes controladas.
5. Medir perplexidade, taxa de resposta legível, acurácia por domínio, calibração de incerteza, uso correto de fontes e latência. Exigir melhora no conjunto de teste, não só no treino.
6. Manter a publicação bloqueada até que os gates automáticos passem e uma pessoa aprove o hash exato do ONNX.

## Modalidades locais

Os módulos de transcrição e legenda visual foram integrados ao site e os testes unitários dos avaliadores independentes passaram. Ainda não existem conjuntos PT-BR de áudio de referência e imagens com anotação humana suficientes para reportar WER/CER ou qualidade visual real. Portanto, as modalidades estão integradas em caráter inicial, mas **não aprovadas por benchmark de campo**.
