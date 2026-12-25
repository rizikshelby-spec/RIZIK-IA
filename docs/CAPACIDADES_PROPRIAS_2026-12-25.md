# Capacidades próprias v3 — só a BACH aprendendo com os dados dela

Regra do mantenedor: **nada de outras IAs — só a BACH.** Esta camada é
aprendizado feito pela própria BACH, local, a partir dos dados do projeto.
Nenhuma API/modelo externo e nenhum modelo pré-treinado de terceiros; o teste
audita o módulo com `auditarSemIAExterna` a cada execução.

Arquivo novo `capacidades_proprias.js`, sem editar arquivos existentes e sem
tocar em `mente.js`, `index.html` ou módulos de consciência.

## O que entrou

| Capacidade | Como a BACH aprende/faz sozinha |
|---|---|
| Embeddings próprios | Coocorrência no corpus da BACH → PPMI → SVD truncada (iteração de potência com deflação). Vizinhos de palavra, vetor de documento e similaridade, exportável em JSON |
| Reranker aprendido | Regressão logística treinada nos exemplos rotulados do projeto sobre as características da busca híbrida; reordena resultados com nota aprendida |
| Voz própria (palavra isolada) | MFCC clássico local (pré-ênfase, Hann, FFT, banco mel, DCT) + DTW contra modelos gravados pelo próprio usuário, com rejeição quando nada combina |
| Segmentação para OCR próprio | Limiar de Otsu + componentes conectados, caixas em ordem de leitura — etapa de preparação do OCR da BACH |
| Aprender com o uso | Bandit UCB escolhe estratégias explorando o novo e preferindo o que recompensa |
| Aprendizado ativo | Seleciona o que vale rotular/perguntar primeiro: maior incerteza com diversidade |
| Código | Grafo de dependências entre arquivos, detecção de ciclos, ordem de carregamento e análise de impacto ("quem quebra se eu mexer aqui?") |
| Temporal PT-BR | "amanhã", "daqui a 3 dias", "próxima sexta", "dia 10/01" viram data e prazo |
| Restrições | Resolvedor backtracking com MRV para problemas de atribuição/escala |
| Portão de qualidade | Aprova/bloqueia por acurácia mínima e regressão máxima — para o CI não deixar uma "melhoria" piorar a BACH |

## Limites honestos

- Embeddings PPMI/SVD aprendem do corpus que receberem: corpus pequeno,
  vocabulário pequeno. Qualidade cresce com o corpus próprio da BACH.
- Reconhecimento de voz é de **palavra isolada** contra modelos do usuário,
  não transcrição de frases. Transcrição geral continua sendo o ASR próprio
  previsto no plano de modalidades.
- Segmentação prepara o OCR; ainda não reconhece caracteres.
- Reranker precisa de exemplos rotulados do projeto para aprender pesos bons.

## Teste

```bash
node scripts/testar_capacidades_proprias.mjs
node scripts/testar_capacidades_avancadas.mjs
node scripts/testar_capacidades_ampliadas.mjs
```
