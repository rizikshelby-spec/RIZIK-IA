# Diagnóstico da origem da geração incoerente — 24/12/2026

## Decisão

Não iniciar pré-treinamento, SFT, DPO ou qualquer atualização de pesos como tentativa de corrigir as saídas observadas no diagnóstico de 20 tarefas. Preservar todos os checkpoints, tokenizers, relatórios e os 31 casos congelados.

## Evidências observadas

- O diagnóstico comparativo de 20 tarefas produziu texto legível apenas em trechos isolados; ambos os checkpoints falharam amplamente em semântica, instruções, matemática, código, continuidade e formato.
- A base registrada no histórico de treinamento tinha 1.080.113 tokens BPE de treino para 2.215.296 parâmetros (aprox. 0,4876 tokens/parâmetro), muito abaixo do piso operacional de 20 tokens/parâmetro já aplicado pelo preflight.
- O experimento SFT anterior registrou aproximadamente 141 mil tokens-alvo assistant, abaixo do mínimo operacional atual de 500 mil. Os dois candidatos SFT anteriores reprovaram o benchmark congelado (0/31).
- A redução da loss de validação e o aumento de frequência de EOS não produziram respostas semanticamente corretas. EOS não é uma correção de capacidade linguística.

## Auditoria por camada

### Tokenização e decodificação

Os testes existentes já verificavam round-trip de UTF-8 em português, acentos e emojis, além da paridade de IDs entre Python e JavaScript. Isso não prova que o tokenizer de produção seja íntegro em todos os casos. A validação estrutural foi fortalecida para rejeitar merges com referências futuras/inválidas, bytes inconsistentes e duplicações. Não foi alterado nenhum tokenizer de checkpoint nem seu hash.

### Formato de exemplos e máscara SFT

O serializador atual usa `Usuário:\n` para entradas user e `BACH:\n` para assistant. O conteúdo recebe quebra de linha; cada resposta assistant recebe um EOS. A máscara supervisiona somente conteúdo assistant e EOS. Foram acrescentados testes para confirmar que os tokens-alvo correspondem exatamente à resposta assistant mais um EOS, sem loss nos tokens user.

### Prompts e separadores

A construção atual do prompt de validação usa os mesmos marcadores textuais do treino. Foi acrescentado teste de regressão para a sequência de prefixo user + marcador assistant. Não há evidência suficiente de que um descompasso de separadores explique a incoerência geral.

### EOS

O motor já tem teste que força EOS e confirma parada no primeiro EOS. O SFT anterior experimentou pesos EOS 1.0 e 4.0; o segundo aumentou encerramentos, mas não melhorou a qualidade semântica. Não aumentar o peso EOS como solução principal.

### Aprendizagem de relações pergunta–resposta

A evidência atual aponta subtreinamento e falta de escala/diversidade, não uma falha isolada no decodificador. Texto de pré-treino e conversas supervisionadas cumprem papéis diferentes. Não se deve tentar compensar corpus insuficiente com mais épocas, mais passos, prompts artificiais ou gabaritos dos conjuntos de avaliação.

## Critérios antes de qualquer novo treinamento

1. Ampliar apenas fontes de pré-treino com direitos, edição, proveniência e uso comercial aprovados por revisão independente por documento.
2. Ampliar separadamente diálogos humanos PT-BR originais, com consentimento explícito para treinamento e uso comercial, diversidade de autoria e revisão de privacidade.
3. Manter validação e teste separados por origem, autoria, tarefa e estrutura; nenhum holdout pode migrar para treino.
4. Recalcular tokens BPE reais e diversidade/deduplicação sobre os arquivos aprovados. O preflight de pré-treino precisa passar antes de criar o otimizador.
5. O SFT só pode ser considerado quando passar o preflight de base e os mínimos atuais de conversas, tokens assistant e holdouts.
6. Validar a geração com tarefas inéditas, revisão semântica cega e os gates independentes; não usar os 20 prompts diagnósticos nem os 31 casos congelados como exemplos de treino.

## Estado

- `training_started=false`
- `sft_started=false`
- `checkpoint_modified=false`
- `checkpoint_approved=false`
- `publication_approved=false`

Este documento registra diagnóstico e controles. Não declara a BACH conversacionalmente aprovada.


## Adendo — alinhamento do diagnóstico de 20 tarefas (24/12/2026)

Uma inspeção posterior encontrou que `scripts/diagnosticar_transformer_independente.py` ainda codificava cada mensagem como uma string integral (`Usuário:\\n + conteúdo` ou `BACH:\\n + conteúdo`). Isso divergia das fronteiras de `encode_conversation()`: marcador e corpo são tokenizados em chamadas separadas, e respostas anteriores da BACH recebem EOS depois do newline.

Como Byte-BPE pode mesclar bytes através dessas fronteiras, o relatório anterior de 20 tarefas não deve ser tratado como uma comparação plenamente alinhada ao SFT. A função `prompt_ids()` foi corrigida para reproduzir a serialização do treino; um teste com merge BPE que atravessa a fronteira foi adicionado e incluído na CI. O workflow de diagnóstico foi habilitado também para push em `main`, usando o artefato imutável já preservado.

**Aguardando nova execução:** os resultados corrigidos das 20 tarefas ainda não foram medidos. Os resultados independentes de 23 tarefas de turno único usam codificação segmentada e não são invalidados por este achado. Nenhum checkpoint foi alterado e nenhum treinamento foi iniciado.
