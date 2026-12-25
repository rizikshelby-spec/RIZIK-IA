# Capacidades avançadas v2 — 2026-12-25

Segunda camada sobre `capacidades_ampliadas.js`: arquivo novo
`capacidades_avancadas.js`, sem editar nenhum arquivo existente e sem tocar
em `mente.js`, `index.html` ou módulos de consciência, para conviver com o
trabalho paralelo de outra IA.

## Base da pesquisa

A literatura recente de agentes converge nos mesmos núcleos: deliberação com
autorreflexão e verificação, planejamento hierárquico, memória e recuperação,
chamada de ferramentas com interfaces estruturadas auditáveis, percepção
multimodal, guardrails e avaliação reproduzível
([survey de arquiteturas de agentes](https://arxiv.org/html/2601.01743)).
Na recuperação, o padrão de produção é busca híbrida: BM25 para termo exato
(código, nome, identificador) + vetor para variação de forma/significado,
fundidos por Reciprocal Rank Fusion (RRF, k=60) e reranking do topo
([hybrid search BM25 + vectors + RRF](https://tensorvale.dev/data/hybrid-search-bm25-vector-reranking-rag),
[guia prático de RRF](https://aliahmed.si/blog/hybrid-search-bm25-reciprocal-rank-fusion/)).
Memória de produção se organiza em camadas episódica, semântica e
procedimental, com um crítico que avalia a saída antes de entregar.

## O que foi implementado

| Frente | Implementação |
|---|---|
| Busca híbrida | BM25 + vetor local por hashing (tokens + trigramas, tolerante a acento/morfologia), fusão RRF k=60, reranking por cobertura/frase exata/confiabilidade, explicação auditável por resultado; divisão em trechos com sobreposição e título contextual |
| Grafo de conhecimento | Extração de triplas em português (`usa`, `criou`, `fica em`, `depende de`, `faz parte de`…), fatos por entidade e caminho mais curto (BFS) entre entidades |
| Memória em camadas | Episódica com importância e decaimento temporal; semântica com consolidação, fusão de duplicados e conflito resolvido pelo fato mais recente (antigo marcado como substituído); procedimental com taxa de sucesso e recomendação por semelhança |
| Reflexão | Crítico determinístico: resposta fora da pergunta, número sem apoio nas evidências, absolutismo sem prova, requisito faltante, credencial vazada; veredito aprovar/revisar/abster com confiança calibrada e instruções de revisão |
| Decisão | Atualização bayesiana de crença e matriz multicritério ponderada com explicação |
| Planejamento | Busca em feixe (beam search) sobre ações com pré-requisitos/efeitos, pontuando benefício − custo − risco; replanejamento excluindo a ação que falhou |
| Ferramentas | Extração segura de chamada JSON (bloco de código ou puro, reparo de vírgula final), lista de permissões e argumentos obrigatoriamente objeto |
| Guardrails | Detecção/redação de CPF (com dígito verificador), cartão (Luhn), e-mail e telefone; detecção de injeção de prompt em texto de terceiros |
| Diálogo | Classificação de intenção, entidades recentes, tópico, pergunta pendente e resolução de correferência ("ela", "isso") |
| Áudio | Segmentos de fala/silêncio por energia adaptativa, pico/RMS, cruzamentos por zero e centroide espectral com janela de Hann |
| Imagem | Hash perceptual dHash 64 bits e similaridade por distância de Hamming (duplicadas/parecidas) |
| Avaliação | Benchmark por categoria com latência e comparação entre execuções apontando regressão caso a caso |
| Infra | Cache LRU com TTL e limitador de taxa (token bucket) para ferramentas |
| Multimodal | Fusão texto+imagem+áudio com confiança por completude e limites declarados |

## Regra do mantenedor: só a BACH

Nada de outras IAs no projeto: nenhuma API/modelo de IA externa e nenhum
modelo pré-treinado de terceiros. Pesquisa de técnicas é bem-vinda; a
capacidade implementada tem que ser própria da BACH e rodar local.
`auditarSemIAExterna(codigo)` verifica um fonte contra essa regra, e o teste
deste módulo audita os dois arquivos de capacidades a cada execução.

## Limites honestos

- O vetor é **hashing local**, não um modelo neural de embeddings: captura
  forma e vocabulário, não significado profundo. Quando houver um modelo de
  embeddings aprovado no projeto, ele entra no mesmo desenho híbrido.
- Áudio mede sinal; não transcreve. Imagem mede pixels/hash; não reconhece
  objetos, pessoas nem texto.
- Extração de triplas e correferência são heurísticas de português, boas para
  frases claras; não substituem compreensão completa de linguagem.
- Nada é enviado para a rede por este módulo.

## Integração (opcional, revisável)

```js
loadMod("capacidades_avancadas.js", "./capacidades_avancadas.js?v=1", true),
```

Exemplo de uso conjunto com a camada anterior:

```js
const Av = mAv.BACHCapacidadesAvancadas;
const busca = Av.criarBuscaHibrida(documentos);
const achados = busca.buscar(pergunta, { limite: 5 });
const critica = Av.criticarResposta({
  pergunta,
  resposta: rascunho,
  evidencias: achados.map(a => ({ texto: a.texto, confiabilidade: 0.8 })),
});
if (critica.veredito !== "aprovar") { /* revisar ou abster */ }
```

## Teste

```bash
node scripts/testar_capacidades_avancadas.mjs
node scripts/testar_capacidades_ampliadas.mjs
```

## Próximos candidatos (pesquisa contínua)

- Embeddings neurais **próprios da BACH** (treinados pelo projeto, sem modelo
  de terceiros) substituindo/complementando o hashing.
- Reranker aprendido quando houver pares pergunta/documento rotulados.
- OCR e ASR próprios da BACH já previstos no plano de modalidades do repositório.
- Avaliação contínua no CI com os casos de `avaliacao/` e comparação de
  regressão a cada PR.
- Fiação no `index.html` coordenada com quem mantém os arquivos
  compartilhados/consciência.
