# Verificação controlada: loss versus geração (24/12/2026)

## Por que este teste foi acrescentado

A BACH apresentava um risco de diagnóstico: um teste de SFT descartável demonstrava redução da loss em memória, mas não verificava se o mesmo Transformer conseguia gerar a resposta supervisionada quando recebia o prefixo de inferência. Uma queda de loss não garante, isoladamente, que treinamento e geração estejam alinhados.

## Teste novo

`scripts/testar_treino_conversas.py::test_disposable_synthetic_sft_reduces_assistant_loss_without_checkpoint` agora verifica duas coisas no mesmo modelo temporário, mantido apenas em RAM:

1. A loss dos tokens assistant supervisionados diminui após otimização descartável.
2. Com o mesmo tokenizador e os segmentos `Usuário:`, pergunta e `BACH:`, a geração gulosa reproduz o começo da resposta que foi aprendida.

O teste é uma amostra unitária sintética, curta e efêmera. Não é adicionada ao corpus, não é usada em SFT real, não cria checkpoint, não altera pesos persistidos e não usa nenhum dos 31 casos congelados. A suíte apenas verifica o alinhamento entre máscara de treino, prefixo de inferência e decodificação.

## Limites de interpretação

Passar neste teste prova apenas que o pipeline é capaz de aprender e gerar um exemplo minúsculo de forma controlada. Não prova que a base linguística atual tenha escala, diversidade, direitos aprovados ou generalização conversacional. O preflight real continua bloqueado, e nenhum novo treinamento pode começar enquanto isso ocorrer.
