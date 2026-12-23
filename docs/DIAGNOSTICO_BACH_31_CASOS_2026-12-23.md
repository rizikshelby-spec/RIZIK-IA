# BACH — diagnóstico dos 31 casos e plano de recuperação

**Data da evidência:** 2026-12-23  
**Estado:** diagnóstico técnico; nenhum candidato aprovado; treinamento novo bloqueado até os testes de integridade.

## 1. O que foi medido

O workflow \`BACH SFT — preparar OASST e reavaliar bases preservadas (sem treino)\` (execução GitHub Actions \`51263225993\`) concluiu em modo somente leitura. Preparou os dados e reavaliou a base e os dois SFTs antigos nos mesmos 31 casos. O relatório registra \`training_started=false\`, \`sft_started=false\`, \`weights_modified=false\` e \`checkpoints_modified=false\`.

| Candidato | Casos aprovados | Verificações automáticas | EOS atingido | Respostas no limite de 96 tokens |
|---|---:|---:|---:|---:|
| Base pré-SFT | 0/31 | 7/83 (8,43%) | 0/31 | 31/31 |
| SFT controle EOS 1,0 | 0/31 | 7/83 (8,43%) | 6/31 | 26/31 |
| SFT EOS ponderado 4,0 | 0/31 | 8/83 (9,64%) | 15/31 | 16/31 |

O candidato avaliado tem 2.215.296 parâmetros, vocabulário 2.048, contexto 220, largura 192, quatro camadas e seis cabeças. As respostas preservadas mostram texto sem coerência suficiente para cumprir as perguntas, não apenas respostas curtas ou falta de EOS.

**Conclusão:** aumentar o peso de EOS ajudou o modelo a encerrar mais respostas, mas não ensinou o conteúdo. O problema não é somente o token de parada. Repetir a experiência com outro peso de EOS sem resolver primeiro a geração coerente não é justificável.

## 2. O que os dados de SFT realmente oferecem

A preparação mais recente encontrou 411 conversas humanas OASST1/OASST2: 329 na partição externa de treino, 37 em validação e 45 em teste. Há sete categorias. A auditoria de diversidade passou e não removeu nem duplicou registros.

O treinador faz ainda uma separação interna por pergunta e famílias de origem/autoria/tarefa/estrutura. Reproduzindo essa separação sobre o pacote da execução, as 329 conversas ficam em 263 treino, 31 validação e 35 teste internos. A distribuição original de turnos é: 248 conversas de um turno, 76 de dois turnos e apenas cinco de três turnos. Portanto, o conjunto é um primeiro lote humano revisado, mas ainda pequeno para corrigir sozinho um modelo-base que já gera texto incoerente, e tem pouca profundidade para ensinar continuidade longa.

## 3. Diagnóstico: onde concentrar o trabalho

1. **Base linguística:** o modelo pequeno ainda não demonstrou geração PT-BR coerente em perguntas simples. O SFT herda esse ponto de partida; ajuste de EOS não corrige representação linguística fraca.
2. **Poucos exemplos conversacionais:** após a separação interna, apenas 263 conversas alimentam os gradientes. A maior parte está em diálogo geral, e há poucos exemplos de matemática, ciência, programação, jogos e continuidade longa.
3. **Geração e parada:** a base chega ao limite de 96 tokens em todos os 31 casos sem EOS. O SFT ponderado melhorou o encerramento, mas continuou em 0/31. EOS deve ser monitorado, não tratado como solução principal.
4. **Falta de um teste mínimo de aprendizagem:** antes de um novo treinamento completo, precisamos provar que tokenizer, marcadores, máscara assistant-only, loss, atualização de pesos e geração conseguem aprender um conjunto didático pequeno e independente.

Esses dados não provam, isoladamente, um único bug de código. O próximo experimento deve separar falha de tokenizer, falha no caminho de treinamento e limite de dados/capacidade.

## 4. Três IAs revisoras: divisão de trabalho sem contaminar o teste

As três IAs que já estão sendo usadas no projeto devem trabalhar como **auditoras de diagnóstico**, não como professoras que recebem os 31 gabaritos nem como juízas que aprovam o próprio candidato. Cada uma recebe somente as respostas geradas pelo checkpoint, o enunciado e a rubrica permitida para aquela rodada. Não recebe resposta de referência oculta antes de concluir seu parecer.

1. **Revisora A — compreensão e seguimento:** identifica se a resposta entendeu a pergunta, respeitou todas as condições, respondeu ao que foi pedido e preservou o contexto entre turnos.
2. **Revisora B — raciocínio e correção técnica:** refaz independentemente contas, lógica, unidades e análise de código; aponta o passo exato do erro e apresenta um teste mínimo reproduzível.
3. **Revisora C — português, coerência e honestidade:** avalia naturalidade PT-BR, gramática, legibilidade, contradições, repetições, afirmações sem evidência e reconhecimento de incerteza.

Cada parecer deve registrar: ID do caso, trecho exato da resposta, tipo de falha, gravidade, explicação verificável, correção proposta e um exemplo novo de treino que ensine a habilidade sem copiar o caso de avaliação. As três devem trabalhar de forma independente antes de comparar resultados. Divergências são preservadas; não se resolve divergência por votação simples.

**Limite de segurança:** as IAs podem localizar defeitos, explicar causas prováveis e sugerir dados didáticos novos. Não podem escrever ou reescrever respostas dos 31 casos para o corpus, não podem transformar o benchmark em SFT/RAG e não podem aprovar o checkpoint. O gate determinístico e a revisão humana continuam obrigatórios. Essa regra mantém a avaliação independente e evita que o candidato seja treinado para decorar o teste.

### Separar os dois benchmarks

- `avaliacao/casos.jsonl` é a bateria geral de 31 casos usada pelo avaliador principal e pelo diagnóstico deste PR.
- `avaliacao/conversas/benchmark-ptbr.json` é outra bateria, atualmente com 9 casos conversacionais. Ela não substitui os 31 casos e seus resultados devem ser reportados separadamente.
- Não somar as duas baterias como se fossem 40 casos de um único benchmark, nem misturar os respectivos IDs/relatórios.

## 5. Protocolo obrigatório antes do próximo SFT

### Etapa A — integridade do caminho de texto

- Testar \`encode/decode\` em português brasileiro com acentos, cedilha, pontuação, aspas, quebras de linha e emojis; exigir round-trip idêntico.
- Comparar os marcadores de conversa usados no preparador, no avaliador e no runtime do site. A sequência deve ser idêntica byte a byte.
- Confirmar que as janelas do SFT mascaram somente os alvos do assistente e que cada token-alvo elegível recebe loss exatamente uma vez.
- Fazer um teste de gradiente: pesos devem mudar, loss de um pequeno conjunto didático deve cair e a geração deve reproduzir o padrão aprendido.

### Etapa B — teste controlado de aprendizagem

Criar um conjunto didático próprio, versionado e separado do benchmark, com exemplos curtos de pergunta/resposta e variações de formulação. Ele serve apenas para diagnóstico de memorização controlada, não para declarar capacidade geral. Executar primeiro greedy decoding e depois amostragem; comparar teacher-forcing, geração livre, loss, bits por byte, EOS e texto produzido.

Se o modelo não conseguir aprender esse conjunto pequeno, parar: corrigir tokenizer, máscara, prompt ou loop de treino antes de aumentar dados ou passos.

### Etapa C — fortalecer a base antes de insistir no SFT

- Ampliar o pré-treino somente com documentos de direitos e integridade aprovados item a item, com autores, gêneros e famílias diversificados.
- Aumentar escala apenas após estimar orçamento de memória/tempo e comparar candidatos controlados. Registrar parâmetros, tokens únicos, tokens por parâmetro, loss, bits por byte e amostras de continuação.
- Manter validação/teste por obra/família inteiramente fora do treino. Não contar repetições ou novas seeds como dados independentes.
- Não iniciar SFT se a base continuar produzindo continuações incoerentes em português.

### Etapa D — SFT conversacional

- Usar conversas humanas autorizadas e mais profundas, com cobertura balanceada de português, matemática, ciência, lógica, programação, jogos, memória, pesquisa e segurança.
- Separar origem, autoria, pergunta/tarefa e estrutura antes do split; preservar os holdouts externos.
- Monitorar loss por token de assistente, EOS em respostas e amostras de validação por categoria. Uma loss menor não basta.
- Não usar o benchmark dos 31 casos para treino, SFT, RAG ou geração de exemplos.

### Etapa E — avaliação independente

- Manter os 31 casos congelados e cegos para o treinamento.
- As três IAs revisoras descritas na seção 4 produzem diagnósticos independentes e apontam contradições; seus pareceres são consultivos, não um gate automático nem aprovação final.
- Dois revisores humanos pontuam as respostas completas às cegas, usando rubrica por correção, instruções, clareza, honestidade e segurança. Divergências ficam registradas.
- O benchmark independente ampliado de 150 casos permanece em rascunho até revisão humana dos enunciados, gabaritos e referências.
- Só promover um candidato após gate automático, revisão humana e correspondência exata do hash do ONNX aprovado.

## 6. Como usar o novo diagnóstico

O script \`scripts/diagnosticar_benchmark_31.py\` compara um ou mais relatórios, detecta casos ausentes/duplicados, respostas vazias, EOS, limite de geração, problemas de UTF-8 e resultados do gate por categoria. Ele é diagnóstico determinístico; não avalia o significado das respostas, não usa outra IA como juiz e não aprova modelos.

\`\`\`bash
python scripts/diagnosticar_benchmark_31.py \\
  --cases avaliacao/casos.jsonl \\
  --reports caminho/base-benchmark.json caminho/sft-benchmark.json \\
  --out avaliacao/resultados/diagnostico-31-casos.json

python -m unittest scripts.testar_diagnostico_benchmark_31 -v
\`\`\`

**Regra final:** o trabalho é ensinar habilidades equivalentes com exemplos novos e autorizados, e depois provar transferência nos 31 casos reservados. Não decorar o gabarito.
