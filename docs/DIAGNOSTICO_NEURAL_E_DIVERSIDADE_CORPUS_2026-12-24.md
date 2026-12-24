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

## Fila de diversificação — fonte única de verdade

A auditoria do repositório encontrou uma fila mais completa já existente: `data/gutenberg_candidates/expansao-diversidade-hold-2026-12-23.json`, com 14 obras em quarentena e oito grupos autorais adicionais. O pacote associado contém hashes do texto de origem e do texto limpo. Os itens incluem *O Cortiço*, *O Atheneu*, *A Fallencia*, *Innocencia*, *A Escrava Isaura*, *A Pata da Gazella*, *Cantos*, *A Intrusa*, *Ubirajara*, os dois volumes de *O Guarany*, *Ao Entardecer*, *Historias Brazileiras* e *Obras poeticas de Gregorio de Mattos Guerra*.

Todas as permissões continuam false; nenhum item foi importado para o corpus ativo. A proposta de split por autor está documentada em `docs/STATUS_CORPUS_ESCALA_E_HOLDOUTS_2026-12-23.md`: autores inteiros no mesmo split, José de Alencar como candidato de validation e Visconde de Taunay como candidato de test. Essa proposta ainda depende de direitos, hashes exatos e recontagem BPE.

Uma lista temporária de oito candidatos criada durante esta auditoria repetia sete obras desse lote. Ela foi removida para manter uma única fonte de verdade e evitar revisões duplicadas. Não foi adicionada nenhuma autorização nem obra ao corpus ativo.

As cinco descobertas bibliográficas adicionais (#30341, #28691, #29161, #63606 e #34750) permanecem apenas em triagem: ainda sem download, hash fixado ou revisão item a item. Os detalhes e alertas editoriais estão no documento de status de corpus citado acima.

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
- Na auditoria combinada de autoria para SFT: 665 mensagens-alvo assistant, 63 autores, 277 árvores e somente 5 componentes independentes; o maior componente conecta 273 árvores. O gate exige 9 componentes independentes (3 por partição).

A análise de sensibilidade do próprio importador mostra que um limite de duas árvores por autor deixaria somente 34 árvores/42 mensagens assistant-alvo no OASST1 e 9 árvores/24 mensagens no OASST2. Esse filtro não foi aplicado porque destruiria quase toda a escala e ainda deixaria poucos componentes independentes no OASST2. A conclusão correta não é relaxar o isolamento: é tratar o OASST como candidato suplementar, revisar sua estrutura de autoria e ampliar coleta consentida com muitos autores independentes.

As categorias têm presença em sete áreas, mas variedade temática não corrige concentração de autoria. O plano vigente de coleta humana reserva 30 coortes, 1.800 conversas, 30 autores assistant e 90 autores user (120 participantes únicos), com 10 categorias e quatro revisões distintas por conversa. O registro ainda está `reserved_unassigned`: não há participantes atribuídos nem conversas coletadas. Para a próxima coleta, medir separadamente autores únicos, distribuição de mensagens por autor, componentes independentes, duplicatas e equilíbrio por categoria antes de qualquer SFT.
