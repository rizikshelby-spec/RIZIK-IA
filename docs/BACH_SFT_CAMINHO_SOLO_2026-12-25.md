# BACH — ajuste conversacional no caminho solo (25/12/2026)

## Base preservada
Checkpoint intermediário: 984.776 parâmetros, 19.964.794 tokens só de pré-treino, 4.809 passos, loss de validação 5,1151, 41 tensores alterados, checkpoint salvo e medição lexical 5/200 apenas depois do pré-treino. Portão solo: 12 fontes aprovadas e 0 bloqueadas.

## Regra SFT alinhada ao caminho solo
O SFT não exige pareceres independentes. O histórico permanece verdadeiro: 44 documentos, 132 slots e 0 pareceres concluídos. Nenhum parecer foi inventado e esse histórico não bloqueia fontes licenciadas.

Cada fonte é validada individualmente por:
- licença clara e evidência verificável;
- obrigação de atribuição/licença registrada;
- autorização operacional explícita para SFT e uso comercial;
- SHA-256 esperado idêntico ao arquivo exato;
- ausência de quarentena/reprovação e finalidade SFT declarada.

Fonte sem um desses itens é registrada em `excluded_sources`; não interrompe o processamento de fontes elegíveis. O relatório conserva a origem, inclusive quando o conjunto declara respostas sintéticas geradas por modelo.

## Fontes permitidas neste ajuste
1. GigaVerbo v3 `general-no-reasoning`, Apache-2.0, revisão imutável `ef89c537554c59325974e2a73767fe5cb1460564`, hash `69151aa975ac50fb456e1c7cf60209b05fa6cdd32608b7422c992c6861823dcb`. Obrigação: manter aviso Apache-2.0. Respostas acima de 70 palavras são excluídas.
2. GigaVerbo v3 `instruct-no-reasoning`, Apache-2.0, mesma revisão, hash `4e2dc2b189f7ecbbc1a4b792a5a904616a53c2b31d72b61939f3500049f243ce`. Obrigação: manter aviso Apache-2.0. Respostas acima de 70 palavras são excluídas.
3. 500 diálogos originais PT-BR do PR #345, Apache-2.0 confirmada pelo proprietário, hash original `fc549856301fc1de6d72202108a6a8a286e62db2c5de30c81c729a8fd4458e24`. A autorização operacional SFT/uso comercial nesta branch decorre da decisão atual do proprietário e fica registrada no manifesto; a confirmação de licença anterior não é descrita como revisão jurídica independente.

GigaVerbo é registrado como conteúdo sintético gerado por modelo, conforme manifesto. Essa proveniência não é ocultada. Os subconjuntos `system`, `rewriting`, `summarization` e `translation` ficam fora. OASST1/OASST2 ficam fora, independentemente de Apache-2.0, até superar filtros de privacidade/qualidade e o gate de clusters. Fontes não comerciais, reprovadas ou padronizadas sem conferência também ficam fora.

O candidato corrigido só poderá ser incluído quando tiver manifesto, hash, obrigação e autorização válidos e passar pela auditoria de aberturas/repetição. Nenhum candidato sem essa evidência é promovido automaticamente.

## Auditoria de conversa
O notebook aceita registros JSONL com mensagens ou pares user/assistant, filtra respostas longas por fonte, deduplica prompts e diálogos e audita aberturas de cinco palavras e repetição de quatro-gramas. O SFT usa apenas tokens-alvo das respostas assistant. Holdouts exigem ao menos 20 conversas em validação e teste; os splits e grupos conversacionais explícitos não podem cruzar partições.

## Retomada e relatório
Checkpoint SFT separado e retomável por hash de checkpoint-base, tokenizer, manifesto, corpus e configuração. Registra mistura, exemplos, tokens de resposta por split, fontes excluídas e motivo, passos, loss antes/depois, comparação tensor a tensor, delta L2 e exemplos reais gerados pelo modelo. A classificação heurística não é aprovação de qualidade.

A avaliação de 200 perguntas só abre depois do SFT completo, com a mesma pontuação lexical para comparação e aviso de que ela não mede coerência sozinha. Os 31 casos congelados continuam intocados.

## Estado
Nenhum SFT real foi executado nesta alteração. Os arquivos GigaVerbo devem estar disponíveis no Dataset de entrada do Kaggle com os nomes e hashes do manifesto. Nenhum checkpoint conversacional novo foi produzido. PR #353 permanece draft, aberto e sem merge.
