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
- não exige três pareceres humanos independentes como bloqueio técnico. O histórico global permanece em 44 documentos, 132 slots e 0 pareceres concluídos, sem fabricar pareceres. Cada fonte é avaliada individualmente por licença verificável, obrigação registrada, autorização de treinamento e uso comercial, finalidade SFT, status e SHA-256 exato;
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

## Allowlist conversacional desta rodada

Somente entram fontes Apache-2.0 com hash conferido e autorização operacional explícita: GigaVerbo v3 `general-no-reasoning` e `instruct-no-reasoning`, limitadas a respostas do assistente com até 70 palavras, e os 500 diálogos originais PT-BR com licença Apache-2.0 confirmada pelo proprietário e hash vinculado. Um candidato corrigido só pode entrar se o manifesto declarar `candidate_corrected=true`, `opening_audit_passed=true`, licença Apache-2.0, autorização e hash exato; sem essa evidência permanece excluído. O auditor global de aberturas de cinco palavras e quatro-gramas continua obrigatório. Fontes reprovadas, padronizadas sem conferência, OASST sem filtro, não comerciais ou fora da allowlist são excluídas individualmente com motivo no relatório; não bloqueiam as fontes elegíveis.

O manifesto mantém `source/dataset/config`, licença, obrigação, hash esperado e conferido, autorização e split. As fontes SFT não são usadas no pré-treino nem no tokenizer.

## Bloqueio atual do material

O lote corpus_conversas/conversas.jsonl contém 232 exemplos gerados por IA, e o manifesto atual declara training_permission=false, commercial_use_allowed=false e legal_reviewed=false. Ele continua excluído de pré-treino, SFT, embeddings, RAG e avaliação.

OASST1/OASST2 permanecem em quarentena por falta de filtro e autorização comercial verificável. A fila documental continua registrada como 44 documentos, 132 slots e 0 pareceres concluídos; esse histórico não é alterado nem convertido em aprovação. A ausência de pareceres não bloqueia, por si só, uma fonte Apache-2.0 elegível com licença, obrigação, autorização e hash verificáveis. Fontes não elegíveis são excluídas individualmente.

## Avaliação 200 e casos congelados

A avaliação de 200 perguntas só abre após o SFT terminar; permanece somente medição, sem treino, seleção, ajuste, RAG ou embeddings. A pontuação conserva a mesma regra lexical para comparação com 5/200, mas não mede coerência sozinha. Os 31 casos congelados, avaliacao/casos.jsonl e avaliacao/criterios.json permanecem inalterados e fora de qualquer etapa.

## O que ainda falta para conversa normal

1. Concluir os 132 pareceres humanos independentes dos 44 documentos e aprovar fontes que sejam realmente conversacionais; a autorização de licença, conteúdo e checkpoint deve corresponder ao texto/hash exato.
2. Substituir o corpus sintético/robótico por conversas humanas naturais, atingir os pisos e passar pela auditoria automática de repetição.
3. Rodar o SFT real no Kaggle, retomar pelo checkpoint se necessário e registrar losses, mistura, tokens, passos e tensores.
4. Revisar manualmente os exemplos reais gerados, incluindo casos bons e ruins, e executar avaliação neural independente de conversas multi-turno.
5. Exigir o portão neural independente antes de qualquer declaração de aprovação. CI verde e score lexical de 200 não aprovam conversa normal.

**Estado desta alteração:** ajuste de política e auditoria do SFT; nenhum SFT real foi executado nesta alteração, nenhum checkpoint conversacional foi produzido e nada foi mesclado. CI verde comprova os testes técnicos, não aprovação neural.