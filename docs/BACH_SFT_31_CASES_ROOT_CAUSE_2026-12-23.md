# BACH — diagnóstico dos 31 casos e bloqueio do próximo SFT (2026-12-23)

## Resultado observado

Os artefatos preservados do experimento 50885333622 foram inspecionados. O checkpoint-base e os dois candidatos SFT foram mantidos como experimentais; nada foi publicado.

| Estágio | Parâmetros | Dados/treino | Resultado conversacional |
|---|---:|---:|---:|
| Base Gutenberg v2 | 2.215.296 | 12 obras; 10 treino, 1 validação, 1 teste; 3.462.230 bytes no split de treino | 0/31 casos; 8/83 verificações |
| SFT controle | 2.215.296 | 263 conversas; 141.237 tokens supervisionados assistant | 0/31 casos; 7/83 verificações |
| SFT EOS 4.0 | 2.215.296 | Mesma base, dataset e divisões | 0/31 casos; 6/83 verificações |

Hash do dataset dos dois SFTs: 27d04345ed4d2d1821f67374779d92db08ace9c6a3d8205f6bb0e79e547ce903.

Hash da base usada: 49db9a7366b1d8824ffdb7d94a600c1dabeedf30d624a2279b02658518b14007.

Hash de corpus da base reprovada: 086876b93b044ac8d331b408f6c1861fc27517adf92a90f7af57bdf9982c4b56.

A inspeção das amostras geradas encontrou texto sem coerência, fragmentos de tokens e repetição. O aumento do número de respostas que chegam a EOS não melhorou a qualidade. Logo, EOS não é a causa principal e não deve ser novamente ajustado como solução isolada.

## Causas confirmadas e correções aplicadas nesta branch

1. **Base linguística fraca para instruções.** O pré-treino que gerou a base usada não tinha o gate de tokens BPE/parâmetro agora existente no código. A nova workflow Gutenberg exige minimum_train_scale_gate_passed=true e pelo menos 20 tokens BPE de treino por parâmetro. Essa relação é uma referência de escala do projeto, não garantia universal de qualidade.
2. **Dados conversacionais insuficientes.** O SFT anterior supervisionou apenas 141.237 tokens de respostas assistant. O novo preflight exige, como limite operacional inicial do projeto, no mínimo 500 conversas e 500.000 tokens de respostas assistant, além de cinco categorias, duas fontes aprovadas e holdouts externos com pelo menos 25 conversas cada. Esses mínimos evitam repetir o experimento pequeno; passar neles não garante aprovação.
3. **Repetição exata de experimento proibida.** O novo preflight bloqueia os hashes da base, corpus e dataset anteriores, e compara os hashes do conjunto preparado com os arquivos efetivamente usados.
4. **Possível contaminação do benchmark.** O preflight compara as perguntas do arquivo de treinamento com os 31 prompts de avaliação e bloqueia correspondências exatas. O benchmark continua fora do SFT.
5. **Falso negativo no teste de código.** O padrão de console.log/console.assert tinha escape excessivo e podia exigir uma barra invertida literal. O padrão foi corrigido e ganhou teste positivo com JavaScript válido.
6. **Contrato do objetivo SFT no gate de publicação.** O treinador registra 'assistant-only next-token loss with explicit EOS target', mas o gate só aceitava 'assistant-only next-token loss'. O gate agora aceita ambos os nomes documentados, mantendo as verificações de hash, ONNX, proveniência e revisão humana.

## Novo fluxo protegido

O workflow antigo de comparação pareada EOS foi desativado, pois ambos os candidatos falharam em 0/31. Um fluxo novo, exclusivamente manual, foi adicionado:

.github/workflows/treinar-bachgpt-sft-validado.yml

Ele exige:
- autorização textual explícita para executar o experimento;
- ID escolhido manualmente para artefato da nova base;
- ID escolhido manualmente para o pacote conversacional ampliado;
- preflight com os arquivos e hashes exatos;
- um único SFT controle com peso EOS padrão 1.0;
- exportação ONNX e benchmark dos 31 casos;
- preservação do artefato com published=false.

O fluxo não ativa o modelo, não altera artifacts/bach-chat/status.json e não escreve aprovação em avaliacao/aprovacao.json.

## O que ainda precisa acontecer

- Preparar uma base Gutenberg maior e autorizada que passe o gate de escala atual.
- Ampliar o conjunto de conversas humanas licenciadas/revisadas até passar o preflight.
- Executar o novo SFT somente com IDs de artefatos escolhidos explicitamente.
- Inspecionar as respostas geradas, avaliar os 31 casos e o benchmark multi-turn separado.
- Fazer revisão humana real e aprovar o hash ONNX exato antes de qualquer publicação.

## Referência técnica

O SFT padrão é treinamento autoregressivo de próximo token, com os rótulos das mensagens assistant supervisionados e tokens do usuário/padding mascarados conforme o formato. EOS marca o fim do turno, mas não transforma uma base linguisticamente fraca em um assistente. A documentação de SFT/TRL descreve a perda de próximo token e os mecanismos de máscara para treinar apenas respostas assistant. A avaliação automática continua sendo um gate verificável, não substitui leitura humana.

## Baseline pós-correção BPE — 23/12/2026 (pré-SFT)

Execução somente de avaliação: https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/51279029106

- Checkpoint, ONNX e pesos: idênticos ao artefato-base preservado; nenhum treinamento foi iniciado.
- Tokenizer/segmentação: correção BPE aplicada para alinhar as fronteiras de marcadores e conteúdo entre o benchmark e o treino.
- Arquivo congelado: 31 casos; blob SHA-1 confirmado pelo workflow: `e74424f03eca511a10bb861268cf1e276631a006`.
- Resultado após correção BPE: 0/31 casos aprovados, 6/83 verificações, quality gate reprovado.
- Baseline anterior com o mesmo checkpoint: 0/31 casos, 8/83 verificações.
- Variação após a correção BPE isolada: 0 casos ganhos e -2 verificações; a correção de representação não demonstrou aprendizagem nem melhora de generalização.

Esta é uma linha de base de engenharia, não a avaliação final de um novo SFT. Nenhuma resposta individual foi usada para ajustar dados, pesos, prompts ou limiares. A avaliação pós-SFT só pode acontecer depois de um novo checkpoint que passe o preflight real, em um run independente; os 31 casos permanecem congelados e exclusivos de avaliação.
