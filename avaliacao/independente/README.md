# Benchmark independente por domínio — versão ampliada

## Estado
**Rascunho — revisão humana pendente.** Não usar para declarar a BACH aprovada, promover candidato ou comparar modelos publicamente antes da revisão.
Arquivo: `avaliacao/independente/benchmark_dominio_v1.json`

## Cobertura
- Matemática: 50 casos de aritmética, porcentagem, álgebra, geometria, probabilidade, estatística, trigonometria e cálculo.
- Ciências: 50 casos de física, química, biologia, ecologia, fisiologia, astronomia e método científico.
- História: 50 casos de História do Brasil, do período colonial à redemocratização.
Total: **150 casos**, com níveis básico, intermediário e avançado. Cada caso contém resposta esperada, etapas/fatos, rubrica, armadilhas e referência.

## Proteção contra contaminação
- Uso exclusivo para avaliação: proibido em pré-treino, SFT, RAG ou geração de exemplos.
- Gabaritos fora do contexto do candidato durante avaliação cega.
- Congelar versão revisada antes de testar candidato.
- Não copiar perguntas ou respostas para treinamento.
- Não converter erros do benchmark em dados de treino sem criar avaliação independente nova.
- Registrar respostas, versão do candidato, parâmetros, data, hash e avaliadores em relatório separado.

## Revisão e protocolo
1. Dois avaliadores revisam cada pergunta, gabarito, referência e critério sem ver respostas de candidatos.
2. Especialistas conferem cálculos, unidades, formulações científicas, datas e interpretações históricas.
3. Corrigir ambiguidades e registrar divergências antes do congelamento.
4. Executar sem mostrar gabaritos ao candidato; registrar respostas integrais, latência, ferramentas e fontes.
5. Dois avaliadores pontuam cegamente em escala de 0 a 4 e resolvem divergências.
6. Reportar métricas por domínio, habilidade e tipo de erro; repetir com questões inéditas de controle.
Não há limiar de aprovação definido. Ele deve ser acordado antes dos resultados e não pode ser alterado após a avaliação.

## Fontes e limites
Referências são fontes para conferência, não licenças de treinamento. OpenStax apoia tópicos didáticos matemáticos e científicos; Arquivo Nacional, Memórias Reveladas, Imprensa Nacional, Fundação Cultural Palmares, Biblioteca Nacional, FGV CPDOC e Museu Histórico Nacional apoiam revisão histórica. Referência ampla não substitui revisão item a item. Revisores devem confirmar que cada página sustenta a resposta esperada e verificar simplificações, anacronismos, unidades, causalidade e ausência de apagamento histórico.

## Limitações
150 casos constituem uma bateria inicial ampliada, não cobertura exaustiva. Há subáreas com amostra reduzida. O benchmark não mede sozinho qualidade conversacional, memória, programação, pesquisa web ou multimodalidade. Revisão humana continua pendente e esta versão não está congelada.

## Revisão documental

A revisão técnica parcial de consistência e alinhamento das fontes está registrada em [REVISAO_DOCUMENTAL_V1.md](./REVISAO_DOCUMENTAL_V1.md). Ela não substitui a revisão humana independente, que permanece pendente. O benchmark continua bloqueado para treinamento, SFT, RAG e pré-treinamento.

