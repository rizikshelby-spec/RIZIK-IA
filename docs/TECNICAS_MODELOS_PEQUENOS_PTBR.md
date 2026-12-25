# Técnicas para conversa em português com modelos pequenos

**Objetivo:** registrar opções técnicas; nenhuma dependência ou dado de terceiros foi incorporado ao corpus BACH.

## Recomendações práticas

1. **Curadoria antes de volume.** Deduplicar por pergunta e resposta normalizadas, agrupar exemplos por origem/família antes de separar treino e validação, equilibrar domínios e revisar manualmente amostras. O estudo Biatron para português brasileiro relata ganhos com mistura de dados cuidadosamente planejada e especialização por curadoria, mas treinou 300 bilhões de tokens e não demonstra que o mesmo resultado seja alcançável em hardware doméstico. Fonte: https://aclanthology.org/2026.propor-1.86/.
2. **SFT enxuto com LoRA/QLoRA.** Em vez de atualizar todos os pesos, adaptar matrizes de baixa dimensão; QLoRA congela o modelo base quantizado em 4 bits e treina adaptadores, reduzindo memória. O artigo demonstra até 65B em GPU de 48 GB; isso não significa que 65B caiba em celular ou PC modesto. Começar com modelo pequeno e medir memória, tokens/s, loss, EOS e qualidade humana. Artigo: https://arxiv.org/abs/2305.14314. Implementação QLoRA: https://github.com/artidoro/qlora (repositório declara MIT; conferir dependências e licença de cada pacote antes de uso).
3. **Quantização para inferência, não como substituto de treinamento.** Pesos 4/8-bit podem reduzir RAM/armazenamento e acelerar inferência em hardware compatível, com possível perda de qualidade. Comparar logits/saídas com baseline, medir latência e testar PT-BR. A quantização não resolve corpus fraco nem comprova melhora neural.
4. **Contexto e sequência eficientes.** Usar sequências compatíveis com o corpus real, padding eficiente, gradient accumulation e checkpointing quando suportados. FlashAttention pode ajudar em hardware compatível, mas a implementação exige GPU e dependências adequadas; não assumir aceleração em CPU/iPhone.
5. **Avaliação independente.** Manter conjunto de avaliação separado e congelado, medir naturalidade PT-BR, precisão, segurança, continuidade, repetição e honestidade. Fazer comparação pareada com a mesma configuração e revisão humana cega; não tratar correspondência lexical como acerto.
6. **Dados sintéticos com controle.** Gerar exemplos apenas como material candidato; filtrar respostas genéricas, repetitivas, factualmente inventadas e instruções perigosas. Verificar manualmente uma amostra estratificada e revisar a distribuição inteira antes de liberar. Dados sintéticos não ganham direitos de terceiros por terem sido parafraseados.

## Candidatos e licenças

- **Biatron (paper PROPOR 2026):** pesquisa de modelo de 345M parâmetros focado em PT-BR; artigo é fonte de método e resultados, não uma licença automática para dados, pesos ou código. Não importar artefatos sem verificar licença específica. https://aclanthology.org/2026.propor-1.86/.
- **QLoRA (artigo):** método técnico publicado em NeurIPS 2023. A licença do artigo não licencia automaticamente código, kernels, modelos base ou datasets. https://arxiv.org/abs/2305.14314.
- **Código QLoRA:** o repositório declara MIT. A licença do repositório não cobre automaticamente bibliotecas, modelos-base nem dados externos. https://github.com/artidoro/qlora.
- **TeenyTinyLlama:** estudo de SLMs em português brasileiro; o artigo relata experimentos em uma NVIDIA A100 de 40 GB. É referência técnica, não prova de viabilidade de treino completo em equipamento de baixo custo. Verificar separadamente as licenças de código, pesos e corpora antes de reutilizar. https://www.sciencedirect.com/science/article/pii/S2666827024000343.

## Decisão para a BACH

Prioridade: qualidade/diversidade do corpus autorizado, avaliação independente e SFT experimental com adaptadores em cópia de pesos, somente após os gates de direitos e revisão. Não baixar nem incorporar datasets, pesos, modelos, código ou checkpoints de terceiros nesta etapa. Nenhuma técnica dispensa os gates de autorização, hashes, integridade e avaliação da BACH.
