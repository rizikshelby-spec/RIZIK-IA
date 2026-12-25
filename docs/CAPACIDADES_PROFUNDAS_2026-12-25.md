# Capacidades profundas v4 — fronteira de pesquisa, só a BACH

Regra do mantenedor: **nada de outras IAs — só a BACH.** As técnicas vêm da
literatura de pesquisa, mas implementação e aprendizado são próprios, locais,
sem API/modelo externo e sem modelo pré-treinado de terceiros. O teste audita
o módulo com `auditarSemIAExterna`.

Arquivo novo `capacidades_profundas.js`; nenhum arquivo existente editado,
sem tocar em `mente.js`, `index.html` ou módulos de consciência.

## Pesquisa que guiou esta rodada

- Aprendizado contínuo: o dilema estabilidade/plasticidade e o esquecimento
  catastrófico são o problema central de agentes que aprendem por meses;
  famílias de solução incluem regularização (EWC), replay e isolamento de
  parâmetros.
- Síntese de programas e regressão simbólica: MCTS e programação genética
  competem na busca de expressões/programas a partir de exemplos e dados,
  equilibrando exploração e aproveitamento.

## O que entrou

| Capacidade | Para quê |
|---|---|
| Atenção multi-cabeça | Bloco básico de sequência com máscara causal, pesos saindo do conteúdo |
| Aprendizado contínuo (EWC) | Aprender tarefa nova protegendo pesos importantes das anteriores (Fisher diagonal) |
| Buffer de replay priorizado | Revisar o que mais surpreendeu, contra esquecimento |
| Predição conformal | Conjuntos de resposta com cobertura garantida; incerteza vira sinal para abster/perguntar |
| ECE | Medir se a confiança declarada bate com o acerto real |
| MCTS (UCT) | Planejar explorando futuros possíveis antes de agir |
| Síntese de programa | Descobrir a menor regra que acerta todos os exemplos entrada→saída |
| Regressão simbólica | Evoluir fórmula que explica dados ruidosos, penalizando complexidade |
| Modelo de mundo | Aprender transições, prever consequências, medir surpresa e incerteza |
| Otimização bayesiana | Sugerir o próximo experimento caro que mais vale testar (GP + melhoria esperada) |
| Inferência causal | Efeito ajustado por confundidores vs correlação ingênua (paradoxo de Simpson) |
| Interação tardia (MaxSim) | Busca fina termo-a-termo sobre os embeddings próprios |
| Meta-aprendizado (Reptile) | Inicialização da qual poucos passos adaptam a tarefa nova parecida |

## Limites honestos

- EWC protege, mas há trade-off real: proteger demais a tarefa antiga custa
  aprendizado da nova. O parâmetro `lambdaEWC` expõe esse equilíbrio.
- Conformal garante cobertura no conjunto de calibração trocável; mudança de
  distribuição enfraquece a garantia.
- MCTS, síntese e regressão simbólica são buscas: qualidade cresce com o
  orçamento de simulações/gerações, e os limites são parâmetros explícitos.
- Causal aqui é ajuste por estratificação dos confundidores informados;
  confundidor não medido continua sendo risco declarado.

## Teste

```bash
node scripts/testar_capacidades_profundas.mjs
node scripts/testar_capacidades_proprias.mjs
node scripts/testar_capacidades_avancadas.mjs
node scripts/testar_capacidades_ampliadas.mjs
node scripts/validar_bach.mjs
```
