# Plano técnico de evolução da BACH AI

Atualizado em 2026-12-17. Este documento define a ordem de construção e os critérios para considerar cada etapa pronta.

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
- O fluxo principal tenta a geração própria em um estágio tardio, depois de diversos módulos de resposta determinística. Isso contribui para a experiência de bot e ainda precisa de uma reorganização cuidadosa, preservando comandos e ferramentas.
- corpus_conversas/conversas.jsonl existe e contém 232 exemplos originais, com uma única origem e sem categorias explícitas. Esses dados são experimentais e precisam de revisão.
- O candidato conversacional anterior foi reprovado na auditoria de 13/12/2026: 4/55 verificações objetivas e 0/20 casos completos. Não deve ser publicado.
- Está em preparação uma integração isolada do GigaVerbo-v3 SFT para um piloto de SFT. O dataset é sintético e filtrado por LLM-as-a-judge; não equivale a respostas verificadas por humanos.
- Os módulos JavaScript de pesquisa, memória e ferramentas são camadas do sistema, não substitutos do treinamento do modelo.

## Ordem de execução e portas de qualidade

### Fase A — Integridade do núcleo
- [x] CI passa em sintaxe JS, testes do tokenizer, arquitetura, máscara causal, loss e ONNX.
- [x] KV Cache: equivalência full-forward versus prefill + decode no PyTorch.
- [x] KV Cache: equivalência PyTorch versus ONNX Runtime em prefill e decode.
- [ ] Medir tokens/s, tempo até primeiro token, RAM e aquecimento no iPhone real.
- [ ] Só então marcar KV Cache como pronto.

### Fase B — Dados e inteligência linguística
- [x] Preparar ingestão isolada do GigaVerbo-v3 SFT com revisão imutável, streaming, seleção balanceada de 11 subconjuntos no-reasoning, deduplicação e proveniência.
- [x] Manter a preparação em diretório próprio e não substituir o corpus conversacional ativo.
- [x] Bloquear uso comercial/publicação do piloto até revisão de proveniência e direitos de cada fonte subjacente.
- [ ] Executar o piloto, auditar o relatório de exclusões e verificar diversidade efetiva após tokenização/contexto.
- [ ] Criar holdout adicional e independente, nunca usado no treino nem para ajuste de hiperparâmetros.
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

- Priorizar exemplos escritos/revisados por pessoas, conteúdo próprio e fontes com direitos claros.
- Exceção experimental autorizada pelo proprietário: GigaVerbo-v3 SFT poderá ser usado somente como candidato interno de SFT, porque suas respostas são sintéticas geradas por Qwen e filtradas por outro modelo, não respostas humanas verificadas. Essa exceção não transforma os exemplos em verdade factual nem em corpus canônico.
- Fixar a revisão do dataset, guardar hashes, categorias, ids, proveniência, licença e relatório de filtros.
- Não treinar variantes com rastros de raciocínio oculto no primeiro piloto; excluir inicialmente trajetórias agentic, long retrieval e tool call, até que contexto e execução de ferramentas tenham avaliações próprias.
- Bloquear publicação comercial do candidato até revisão da licença do dataset e das origens subjacentes dos prompts/conteúdos.
- Manter validação/teste independentes, sem vazamento de famílias de prompts, e preservar o benchmark fixo fora do treinamento.
- Não ingerir conversas privadas, dados pessoais, credenciais ou segredos sem base legal e autorização.

## Métricas mínimas

- **Modelo:** loss de treino/validação/teste, perplexidade, taxa de tokens desconhecidos (deve ser zero com byte-level BPE), estabilidade e tamanho do checkpoint.
- **Respostas:** aderência à instrução, correção factual, clareza, consistência multi-turno, honestidade quando não sabe e qualidade em português.
- **Pesquisa:** precisão/recall de recuperação, cobertura de fontes, frescor, citações corretas e taxa de resposta sem evidência.
- **Ferramentas:** seleção correta, parâmetros válidos, sucesso da execução e verificação do resultado.
- **Dispositivo:** tempo até primeiro token, tokens por segundo, memória, consumo/temperatura e falhas por navegador.

## Regra de engenharia

Nenhuma otimização ou capacidade será declarada pronta só porque o código foi escrito. Exigir teste automatizado, teste funcional e medição no dispositivo-alvo. Nenhum ganho de velocidade será anunciado sem benchmark comparável; nenhuma inteligência será anunciada sem avaliação em conjunto independente.


## Reavaliação obrigatória do checkpoint-base — 2026-12-17

O artefato da execução `49145442121` foi baixado e avaliado diretamente, sem alterar seus pesos. Identidade do artefato: ZIP SHA-256 `02923eb6a26dd4de058323ec5a5286d644f399bf5391b54da28b60d90034e4f9`; checkpoint `bach_core.pt` SHA-256 `94806a3e933a6ce1d863eab3cd34948f49a8d7046f2e570256e5be4a0b807499`; ONNX SHA-256 `41dc73fb9f5f8bde76af0b75e0cb2edbc3d834cb0c81e8a86fc2c95fa5870bda`; tokenizer SHA-256 `d0c90059cc77bf4177bad0d711e2105d7fc23da3471f4921997fa189051262e`.

Resultado no benchmark fixo de 31 tarefas: 6/83 critérios (7,23%), 0/31 tarefas aprovadas (0%). Limites exigidos: 75% dos critérios e 60% das tarefas. O checkpoint está reprovado para SFT e não pode ser ativado.

Diagnóstico verificável do pré-treino: 15 documentos, 11 de treino, 2 de validação e 2 de teste; apenas 1.200 passos; 957.184 parâmetros; BPE 1.024; contexto 256; loss de validação 4,8834 e teste 4,9400. Os 15 textos do artefato são majoritariamente obras literárias históricas e textos científicos antigos, não um corpus amplo de português brasileiro contemporâneo nem dados conversacionais. A auditoria estrutural do corpus não encontrou documentos duplicados nem duplicação substantiva de parágrafos, portanto a reprovação não deve ser atribuída a contaminação por duplicatas. O problema demonstrado é insuficiência de capacidade e cobertura linguística para a tarefa conversacional; aumentar apenas as épocas de SFT não é uma correção aceitável.

Correção de processo: o workflow de pré-treino agora executa o benchmark linguístico após a equivalência ONNX, guarda o relatório mesmo quando o gate falha e só publica `bachgpt-base-model` quando o gate automático passa. O workflow de SFT mantém sua própria avaliação prévia da base. O checkpoint existente foi preservado; nenhum fine-tuning GigaVerbo foi iniciado.

Próxima condição de liberação: preparar um novo corpus de pré-treino com cobertura atual, diversa e autorizada de português brasileiro e tarefas gerais; treinar um candidato-base separado; avaliar com o mesmo benchmark mais revisão humana; somente após aprovação dos dois controles considerar o GigaVerbo-v3 SFT. Não usar o checkpoint reprovado como base aprovada nem como substituto.
