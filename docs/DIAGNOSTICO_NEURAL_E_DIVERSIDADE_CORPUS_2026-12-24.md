# BACH — diagnóstico neural e fila de diversificação do corpus (24/12/2026)

## Decisão imediata

**Nenhum novo pré-treino ou SFT deve ser iniciado ainda.** A auditoria real do corpus-base permanece bloqueada por revisões independentes ausentes, escala insuficiente e concentração de autoria. A fila de obras criada neste commit é apenas uma fila de revisão; não concede direitos nem autoriza download para treinamento.

## Evidência neural atual

A avaliação oficial da `main` (commit `b5aa47bec848d5cdd286fa710ceb52f51afb31fa`) confirmou:

- Runtime determinístico: 23/23; isso não mede o Transformer.
- Inferência direta do checkpoint-base: 0/23.
- Inferência direta do candidato SFT preservado: 0/23.
- EOS do candidato: 2/23 (8,70%), abaixo do mínimo de 50%.
- Os pesos do SFT anterior mudaram em 53/53 tensores e 2.608.511 valores; a alteração dos pesos não se traduziu em capacidade mensurável.
- Os 31 casos congelados permaneceram fora da avaliação e continuam bloqueados.

O candidato SFT histórico tinha 497 conversas de treino, 66 de validação, 61 de teste e 246.932 tokens-alvo assistant. A loss de validação caiu de 4,5368 para 4,4841 (aprox. 1,16%), mas a generalização neural permaneceu 0/23. Portanto, loss menor e pesos alterados não são evidência suficiente de aprendizagem conversacional útil.

## Bloqueio quantitativo do pré-treino

O relatório real de preflight do corpus-base registrou:

| Métrica | Resultado |
|---|---:|
| Parâmetros | 2.215.296 |
| Tokens de treino | 1.676.586 |
| Tokens por parâmetro | 0,756823 |
| Mínimo configurado | 20 |
| Tokens necessários | 44.305.920 |
| Déficit | 42.629.334 |
| Autores literários no treino | 2 |
| Participação do autor dominante | 88,2578% |

Também faltam três revisões independentes por obra. O holdout de validação e o de teste não possuem autores literários inéditos em relação ao treino. O gate está corretamente bloqueando o otimizador.

## Fila de diversificação

Foi criada `data/gutenberg_candidates/ptbr-diversidade-2026-12-24.json` com oito registros candidatos de cinco autores adicionais. A proposta inicial distribui obras de Aluísio Azevedo, José de Alencar e Visconde de Taunay para treino, Raul Pompéia para validação e Bernardo Guimarães para teste.

Essa divisão é somente uma hipótese para revisão. O preflight final deverá confirmar autoria disjunta, hashes, diversidade, concentração máxima e escala em tokens BPE reais. Volumes de `O Guarany` são mantidos na mesma família de obra.

As páginas do Project Gutenberg declaram domínio público nos EUA. Isso não substitui a revisão brasileira nem a verificação da edição específica. Itens com imagens, ilustradores, notas ou notícia biográfica têm essas partes marcadas para exclusão ou revisão separada.

## SFT humano

O artefato mais recente de preparação OASST informou 411 caminhos de conversa e 779 pares de preferência, mas ficou em `blocked_pending_independent_reviews`. OASST1 e OASST2 ainda precisam das revisões de conteúdo, direitos e escopo comercial, cada uma vinculada ao hash exato. Nenhum SFT pode consumir essa preparação enquanto estiver bloqueada.

O arquivo legado `corpus_conversas/conversas.jsonl` permanece explicitamente proibido para treino: seu conteúdo foi gerado por IA e o manifesto marca permissões como falsas.

## Sequência técnica obrigatória

1. Revisar individualmente as obras candidatas e concluir as três aprovações independentes por item.
2. Acrescentar somente obras aprovadas ao manifesto/registro, mantendo os arquivos originais e os hashes.
3. Recalcular token budget BPE, propor splits por obra e autor e executar o preflight estrito.
4. Ampliar o corpus humano de SFT com consentimento e concessão de direitos explícita de cada participante; manter OASST em quarentena até aprovação.
5. Só iniciar pré-treino/SFT se os gates de direitos, escala, diversidade, holdouts e proveniência passarem.
6. Preservar todos os checkpoints; comparar geração direta e loss em holdouts não vistos.
7. Executar as 23 tarefas neurais congeladas e exigir pelo menos 20/23, EOS >= 50%, hashes íntegros e revisão humana.
8. Somente então liberar os 31 casos congelados para comparação individual com o histórico.

## Integridade

Este commit não baixa obras, não altera corpus aprovado, não altera checkpoints, não inicia treino e não executa os 31 casos.

## Diagnóstico de autoria do OASST PT-BR

O relatório de importação mais recente, preservado no artefato `bach-openassistant-ptbr-candidate`, confirma:

- 224.012 mensagens de origem lidas; 411 caminhos PT-BR elegíveis e 1.038 mensagens elegíveis.
- 779 pares de preferência humana, mantidos separados do SFT.
- Categorias: 170 diálogo geral, 72 programação, 60 escrita, 41 ciências, 32 matemática, 20 jogos e 16 tecnologia.
- OASST1: 38 autores-alvo assistant, 297 mensagens-alvo e 156 árvores de autoria; um autor aparece em 92 árvores.
- OASST2: 34 autores-alvo assistant, 368 mensagens-alvo e 121 árvores; quatro autores aparecem em mais de 20 árvores, com contagens máximas de 92, 45, 37 e 33 árvores.

A análise de sensibilidade do próprio importador mostra que um limite de duas árvores por autor deixaria somente 34 árvores/42 mensagens assistant-alvo no OASST1 e 9 árvores/24 mensagens no OASST2. Esse filtro não foi aplicado porque destruiria quase toda a escala e ainda deixaria poucos componentes independentes no OASST2. A conclusão correta não é relaxar o isolamento: é tratar o OASST como candidato suplementar, revisar sua estrutura de autoria e ampliar coleta consentida com muitos autores independentes.

As categorias têm presença em sete áreas, mas variedade temática não corrige concentração de autoria. Para a próxima coleta humana, medir separadamente autores únicos, distribuição de mensagens por autor, componentes independentes, duplicatas e equilíbrio por categoria antes de qualquer SFT.
