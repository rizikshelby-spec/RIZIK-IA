# Plano técnico de evolução da BACH AI

Atualizado em 2026-12-13. Este documento define a ordem de construção e os critérios para considerar cada etapa pronta.

## Objetivo

Construir uma IA própria, com modelo generativo treinado pela equipe do projeto, capaz de conversar em português, resolver tarefas, pesquisar fontes, usar ferramentas, manter contexto e melhorar por ciclos de avaliação. O produto não deve terceirizar a geração de respostas para ChatGPT, Gemini, Claude ou outro provedor de IA.

Uma IA forte é um sistema completo. O modelo neural é o núcleo; dados, treinamento, recuperação, memória, ferramentas, avaliação, segurança e inferência são camadas complementares. JavaScript pode orquestrar essas capacidades, mas não substitui pesos neurais treinados.

## Arquitetura-alvo

1. **Modelo base próprio** — Transformer decoder-only, tokenizer subword/byte-level BPE, previsão do próximo token, embeddings, atenção causal, normalização, MLP e pesos treinados.
2. **Pré-treinamento** — corpus grande, diverso, limpo, deduplicado e legalmente utilizável; divisão por documentos; validação e teste separados; métricas de loss e perplexidade. Dados de baixa qualidade ou repetidos desperdiçam capacidade.
3. **Ajuste para instruções** — exemplos humanos revisados de pergunta/resposta, seguimento de instruções, formatos, recusa segura e uso de ferramentas. A perda deve treinar a resposta, não ensinar o modelo a copiar a pergunta.
4. **Alinhamento de comportamento** — preferências humanas comparativas e correções de respostas; só iniciar quando houver volume e qualidade suficientes. Não simular alinhamento com regras JavaScript.
5. **Raciocínio e planejamento** — decomposição de tarefas, seleção de ferramentas, execução, checagem de resultados e resposta final. Medir acerto; não confundir texto longo com raciocínio.
6. **Pesquisa e conhecimento externo (RAG)** — buscar, extrair, limpar, dividir, indexar, recuperar e citar documentos. Mostrar origem e data; separar conteúdo recuperado de instruções confiáveis; não inventar fontes.
7. **Memória** — contexto da conversa, memória episódica do projeto e preferências persistentes controláveis pelo usuário. Distinguir memória de conhecimento do modelo; permitir revisão e exclusão.
8. **Ferramentas** — calculadora, execução de código em ambiente isolado, leitura de arquivos, pesquisa web, conversão, datas, mídia e integrações. O modelo decide quando chamar; o sistema valida parâmetros e resultados.
9. **Segurança e confiabilidade** — proteção contra prompt injection, vazamento de segredos, conteúdo malicioso, ações sem autorização e respostas factuais sem evidência.
10. **Avaliação contínua** — conjunto fixo de testes em português, holdout intocado, avaliações humanas cegas, testes de regressão, taxa de alucinação, acurácia, recuperação, uso de ferramentas e latência.
11. **Inferência e experiência** — streaming, Worker, KV Cache, quantização medida, carregamento progressivo, cancelamento, limites de memória e telemetria sem dados privados.
12. **Multimodalidade** — imagem, áudio e vídeo somente depois que texto, dados, avaliação e execução estiverem estáveis; cada modalidade exige dados e avaliações próprios.

## Estado verificado do repositório

- Há um Transformer decoder-only pequeno, com BPE byte-level e treinamento em PyTorch.
- O treinador conversacional separa conjuntos por pergunta, usa validação/teste e calcula perda apenas nos tokens de resposta.
- O runtime ONNX Web foi preparado para WASM/CPU; Safari no iPhone não oferece WebGPU no quadro de suporte consultado.
- KV Cache foi implementado no caminho PyTorch/ONNX e no runtime incremental; o CI de 13/12/2026 concluiu com sucesso os testes de equivalência e exportação ONNX no workflow `Validar BACH Generative Core`.
- index.html ainda não chama LLM.generate() no fluxo principal de resposta. Portanto, o modelo próprio ainda não está confirmado como motor da conversa principal.
- corpus_conversas/conversas.jsonl ainda não existe no repositório; o workflow de treino conversacional exige esse arquivo. Não há base para afirmar que o modelo conversacional foi treinado.
- Os módulos JavaScript de pesquisa, memória e ferramentas são camadas do sistema, não substitutos do treinamento do modelo.

## Ordem de execução e portas de qualidade

### Fase A — Integridade do núcleo
- [x] CI passa em sintaxe JS, testes do tokenizer, arquitetura, máscara causal, loss e ONNX.
- [x] KV Cache: equivalência full-forward versus prefill + decode no PyTorch.
- [x] KV Cache: equivalência PyTorch versus ONNX Runtime em prefill e decode.
- [ ] Medir tokens/s, tempo até primeiro token, RAM e aquecimento no iPhone real.
- [ ] Só então marcar KV Cache como pronto.

### Fase B — Dados e inteligência linguística
- [ ] Criar corpus próprio autorizado e documentar fonte/licença. (Bloqueio atual: ainda não há documentos reais nem conversas JSONL no repositório.)
- [ ] Deduplicar e filtrar dados; remover informações pessoais, segredos e conteúdo sem direitos.
- [ ] Criar holdout que nunca entra no treino.
- [ ] Pré-treinar o modelo base com corpus de texto amplo e diverso.
- [ ] Fazer ajuste supervisionado com exemplos humanos de alta qualidade.
- [ ] Comparar checkpoints em benchmarks fixos; não escolher apenas pelo menor loss de treino.

### Fase C — Sistema de conhecimento e ferramentas
- [ ] Auditar pesquisa multi-fonte, extração, deduplicação, ranking e citações.
- [ ] Implementar RAG com índices e atualização incremental.
- [ ] Adicionar planejamento/uso de ferramentas com validação e limites.
- [ ] Implementar memória em camadas com controle do usuário.
- [ ] Avaliar prompt injection e conteúdo não confiável retornado pela web.

### Fase D — Integração e qualidade do produto
- [ ] Integrar LLM.generate() ao pipeline principal apenas quando houver modelo treinado, manifesto/tokenizer compatíveis e testes aprovados.
- [ ] Manter fallback honesto quando o modelo não estiver disponível; não fingir que um módulo JavaScript é o modelo.
- [ ] Criar painel de status: modelo carregado, fonte de resposta (modelo/pesquisa/ferramenta), latência, erro e versão.
- [ ] Remover comandos de barra da interface e testar fluxos reais de conversa.
- [ ] Testar regressão a cada atualização e publicar apenas builds aprovados.

## Política de dados

- Não usar respostas geradas por outros modelos como corpus.
- Usar texto escrito/revisado por pessoas, domínio público ou licença que permita expressamente treinamento.
- Guardar metadados de fonte, licença, data, idioma e processo de limpeza.
- Manter dados de avaliação separados dos dados de treinamento.
- Não ingerir conversas privadas, dados pessoais, credenciais ou segredos sem base legal e autorização.

## Métricas mínimas

- **Modelo:** loss de treino/validação/teste, perplexidade, taxa de tokens desconhecidos (deve ser zero com byte-level BPE), estabilidade e tamanho do checkpoint.
- **Respostas:** aderência à instrução, correção factual, clareza, consistência multi-turno, honestidade quando não sabe e qualidade em português.
- **Pesquisa:** precisão/recall de recuperação, cobertura de fontes, frescor, citações corretas e taxa de resposta sem evidência.
- **Ferramentas:** seleção correta, parâmetros válidos, sucesso da execução e verificação do resultado.
- **Dispositivo:** tempo até primeiro token, tokens por segundo, memória, consumo/temperatura e falhas por navegador.

## Regra de engenharia

Nenhuma otimização ou capacidade será declarada pronta só porque o código foi escrito. Exigir teste automatizado, teste funcional e medição no dispositivo-alvo. Nenhum ganho de velocidade será anunciado sem benchmark comparável; nenhuma inteligência será anunciada sem avaliação em conjunto independente.
