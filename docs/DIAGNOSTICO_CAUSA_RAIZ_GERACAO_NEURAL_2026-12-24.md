# Diagnóstico de causa raiz — geração neural BACH (24/12/2026)

## Escopo e evidência atual

A validação da `main` no commit `3e1c915d16e84268c280ffd38285b4cd8ff9bb22` concluiu em sucesso no run [51686545596](https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/51686545596). O artefato `bach-independent-generalization-report` (ID `17809840287`) executou 23 tarefas novas diretamente no Transformer, sem solver, RAG, web ou outro modelo.

- Base e candidato SFT: **0/23 tarefas de conteúdo aprovadas**.
- Candidato SFT: EOS em **2/23 (8,70%)**.
- O candidato avaliado é histórico: checkpoint SHA-256 `47b5e071a3631ddac03c6fa544477d8ddb851ef5d35910146612db15e85d4dd9`; tokenizer SHA-256 `762b857ae484d4ba08ab3434b53c293b8a217e4dbfe77730c3ad73317fb99117`.
- A geração observada contém frases sem relação com a pergunta, fragmentos de palavras e repetição; não é apenas um erro de critério automático.
- A prova de integridade falhou porque o candidato histórico não contém `integrity.json`. O relatório não comprova o run de treinamento, a evolução da validação ou a integridade final desse candidato. A diferença de pesos entre base e SFT não prova, isoladamente, aprendizagem útil.

## Evidência do pré-treinamento e do SFT histórico

A base tem 2.215.296 parâmetros, vocabulário 2.048 e contexto 220. A contagem BPE independente registrada para o antigo corpus foi de 1.080.113 tokens no treino, aproximadamente **0,4876 token por parâmetro**. A escala é muito inferior à referência diagnóstica de 20 tokens/parâmetro (44.305.920 tokens); a referência é indicativa, não um requisito universal isolado. O preflight atual também bloqueia a base por direitos/revisões pendentes e concentração de autoria. Os valores históricos de autorização nos manifestos antigos não substituem as revisões atuais.

O manifesto do SFT histórico registra:
- 497 conversas de treino, 66 de validação e 61 de teste;
- 246.932 tokens-alvo assistant no treino;
- 735 passos do otimizador em cinco épocas;
- loss de validação-base 4,53684 e melhor loss candidata 4,48410 (melhora relativa aproximada de 1,16%);
- melhor época: **1**; a loss de treino continuou caindo de 4,60504 para 4,38838, enquanto a loss de validação piorou depois da primeira época (4,48410 para 4,49165);
- loss de teste 4,54369.

A auditoria atual exige pelo menos 500 conversas de treino e 500.000 tokens-alvo assistant, além de fonte com direitos e revisões comprovados. Portanto, esse SFT histórico ficaria bloqueado pelo preflight atual. Suas prévias em geração também mostram repetição e baixa coerência; EOS ponderado não corrige esse problema. OASST permanece em quarentena até revisão independente atual, vinculada aos hashes e ao escopo comercial. **Nenhum novo treinamento deve ser iniciado com esse material.**

## Auditoria do caminho de inferência

O repositório já possui testes para:
- round-trip BPE em português e emoji;
- consistência dos IDs Python/JavaScript;
- preservação de fronteiras entre marcadores e conteúdo;
- supervisão exclusiva das respostas assistant e do EOS;
- equivalência do KV-cache com o forward completo;
- geração incremental e reconstrução do cache quando a janela desliza;
- equivalência PyTorch/ONNX e cache incremental.

Esses testes reduzem a probabilidade de erro básico no tokenizador ou no cache, mas não provam que os pesos aprenderam linguagem. A amostra real continua necessária para avaliação. Não foi identificado, nesta auditoria, um defeito isolado de decodificação que explique sozinho os resultados 0/23.

## Causa sustentada pelos dados

A evidência aponta para **subtreinamento severo da base linguística e SFT pequeno/sobreajustado**, com ausência de cobertura conversacional e de instruções suficiente. O problema não pode ser corrigido aumentando a penalidade EOS, repetindo épocas sobre o mesmo conjunto ou alterando o avaliador. É necessário ampliar textos PT-BR legalmente liberados e diversificados para pré-treino, e obter diálogos humanos com autorização comercial explícita e revisável para SFT.

## Proteções e próximos gates

1. Manter OASST e os candidatos Gutenberg adicionais em quarentena até revisões independentes completas por item e hash.
2. Manter os 31 casos congelados permanentemente fora de treino, SFT, RAG, embeddings, exemplos sintéticos e ajustes.
3. Exigir direitos, diversidade por autoria, split por família e preflight estrito antes de criar qualquer otimizador.
4. Só depois de preflight aprovado, executar treinamento controlado, preservar o checkpoint e a evidência de integridade, e medir a generalização em tarefas inéditas.
5. Exigir pelo menos 20/23 tarefas neurais aprovadas, EOS >= 50%, atualização neural verificável, melhora de validação e hashes íntegros antes de liberar a avaliação oficial dos 31 casos.
6. Não publicar candidato sem revisão humana do checkpoint exato e gate de qualidade separado.

## Alteração de CI associada

A validação contínua passa a executar `scripts.testar_treino_conversas` e `scripts.testar_motor_generativo` em todo push/PR, em vez de depender somente do workflow manual de treinamento. Isso automatiza regressões no serializer, máscara de loss, EOS, divisão de dados, proveniência, aprendizado descartável em memória e cache de inferência. Esses testes não contam como aprovação neural nem autorizam treino.
