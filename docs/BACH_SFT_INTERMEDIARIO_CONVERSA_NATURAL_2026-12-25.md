# BACH — ajuste de conversa natural sobre o perfil intermediário (25/12/2026)

## Base real preservada

O SFT parte exclusivamente do checkpoint concluído do perfil intermediário, sem reiniciar nem misturar com pré-treino:

| Métrica | Resultado do checkpoint-base |
|---|---:|
| Parâmetros | 984.776 |
| Tokens de pré-treino | 19.964.794 |
| Passos | 4.809 |
| Perda de validação final | 5,1151 |
| Tensores alterados no pré-treino | 41 |
| Avaliação lexical | 5/200, executada somente depois do treino |
| Portão solo | 12 fontes aprovadas; 0 bloqueadas |

O 5/200 é um resultado lexical comparável, não uma medida de coerência, naturalidade ou raciocínio. Os 41 tensores alterados comprovam atualização de pesos no pré-treino, não conversa normal.

## Fase SFT independente

A célula SFT usa um manifesto separado em BACH_CORPUS/sft/fontes.json (ou BACH_SFT_MANIFEST_PATH). Os arquivos apontados pelo manifesto ficam na mesma árvore e têm SHA-256 conferido antes de serem lidos. A finalidade SFT nunca completa orçamento de pré-treino e não é usada para treinar o tokenizer.

Cada fonte precisa, cumulativamente:
- autorização explícita do proprietário para treinamento, uso comercial, adaptação e distribuição de checkpoint;
- licença identificada, verificada e com evidência;
- três revisões independentes, por pessoas distintas, ligadas ao SHA-256 exato: conteúdo/naturalidade, direitos no Brasil e uso comercial/checkpoint;
- revisão de naturalidade, repetição de aberturas e frases-modelo, integridade da edição, material de terceiros e privacidade;
- status e qualidade aprovados, sem quarentena ou reprovação.

O corpus precisa conter conversas humanas em JSONL com turnos user/assistant alternados, categoria e famílias de origem, autoria, tarefa e estrutura. Há bloqueio de prompts e diálogos duplicados, verificação de aberturas de cinco palavras e repetição de quatro-gramas. Os holdouts são separados por famílias e autoria.

Pisos herdados do treinador conversacional: 500 conversas de treino, 500.000 tokens-alvo de respostas assistant, 26 conversas em cada holdout, 5 categorias, 2 fontes e 4 grupos de autoria; autores de validação/teste devem ser inéditos no treino. A seleção de lotes usa pesos de mistura por fonte, divididos pelo número de janelas de cada fonte, para não deixar um arquivo grande dominar o SFT.

A perda é aplicada apenas aos tokens de resposta assistant. O checkpoint-base é copiado para um baseline SFT separado. A assinatura de configuração inclui hashes da base, tokenizer, manifesto e corpus; checkpoint, otimizador, scaler e estados aleatórios são retomáveis. Checkpoints SFT são gravados em BACH_GPU_INTERMEDIARIA/sft_conversa/, sem substituir o checkpoint intermediário.

## Relatório obrigatório

sft_report.json registra:
- mistura, fonte e hash do corpus;
- exemplos por split e tokens de resposta por split;
- passos concluídos, loss de validação antes/depois;
- comparação tensor a tensor, quantidade de parâmetros/tensores alterados e delta L2;
- arquivo de exemplos gerados de verdade pelo modelo, com flags heurísticas e rótulo humano pendente.

A heurística pode separar candidatos potencialmente bons/ruins para inspeção, mas não substitui avaliação humana. A execução simulada não cria nem usa diálogos de treino reais; ela usa apenas fixtures temporárias para validar o fluxo técnico.

## Bloqueio atual do material

O lote corpus_conversas/conversas.jsonl contém 232 exemplos gerados por IA, e o manifesto atual declara training_permission=false, commercial_use_allowed=false e legal_reviewed=false. Ele continua excluído de pré-treino, SFT, embeddings, RAG e avaliação.

OASST1/OASST2 permanecem em quarentena até completar as revisões independentes por arquivo. A fila documental registra 44 documentos, 132 pareceres independentes obrigatórios e 0 concluídos. Portanto, no snapshot auditado não há corpus conversacional liberado para SFT. O notebook escreve um relatório de bloqueio, preserva o checkpoint-base e não executa nenhum passo conversacional até receber um manifesto aprovado.

## Avaliação 200 e casos congelados

A avaliação de 200 perguntas só abre após o SFT terminar; permanece somente medição, sem treino, seleção, ajuste, RAG ou embeddings. A pontuação conserva a mesma regra lexical para comparação com 5/200, mas não mede coerência sozinha. Os 31 casos congelados, avaliacao/casos.jsonl e avaliacao/criterios.json permanecem inalterados e fora de qualquer etapa.

## O que ainda falta para conversa normal

1. Concluir os 132 pareceres humanos independentes dos 44 documentos e aprovar fontes que sejam realmente conversacionais; a autorização de licença, conteúdo e checkpoint deve corresponder ao texto/hash exato.
2. Substituir o corpus sintético/robótico por conversas humanas naturais, atingir os pisos e passar pela auditoria automática de repetição.
3. Rodar o SFT real no Kaggle, retomar pelo checkpoint se necessário e registrar losses, mistura, tokens, passos e tensores.
4. Revisar manualmente os exemplos reais gerados, incluindo casos bons e ruins, e executar avaliação neural independente de conversas multi-turno.
5. Exigir o portão neural independente antes de qualquer declaração de aprovação. CI verde e score lexical de 200 não aprovam conversa normal.

**Estado desta alteração:** implementação e simulação de primeiro passo; nenhum SFT real foi executado, nenhum checkpoint conversacional foi produzido e nada foi mesclado.