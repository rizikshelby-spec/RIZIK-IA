# Arquitetura de evolução da BACH AI
Versão do plano: 1.1 — 14/12/2026

> Estado canônico conferido em 14/12/2026: consulte [ESTADO_ATUAL_BACH.md](docs/ESTADO_ATUAL_BACH.md). A BACH tem um Transformer decoder-only próprio com checkpoint-base treinado do zero e ONNX validado. O modelo conversacional continua bloqueado porque ainda não há SFT aprovado por revisão humana. Não há inferência por API nem pesos de modelos externos.

## Princípio
A BACH continua sendo o produto e a identidade principal. O núcleo generativo próprio é um Transformer decoder-only com tokenizer Byte-Level BPE. O checkpoint-base existe, mas não é um modelo conversacional aprovado; geração no chat permanece condicionada ao gate de SFT e à revisão humana. Classificadores e regras locais são ferramentas auxiliares, não o LLM.

## As 12 camadas e o estado real

| Camada | Objetivo | Implementação/limite atual |
|---|---|---|
| 1. Dados e curadoria | Dados diversos, limpos, deduplicados, autorizados e avaliados; origem e condições de uso registradas | O checkpoint-base registra 15 documentos (11 treino, 2 validação, 2 teste); esse volume é pequeno. O corpus conversacional existente foi gerado por IA e permanece bloqueado para uso. |
| 2. Arquitetura | Tokenização, embeddings, Transformer/atenção, parâmetros | Transformer decoder-only próprio, Byte-Level BPE, 957.184 parâmetros; checkpoint ONNX e equivalência de exportação verificados. |
| 3. Pré-treinamento | Prever próximo token em grandes corpora | Pipeline implementado e checkpoint-base treinado do zero; ampliar a cobertura depende de um corpus maior, humano e autorizado. |
| 4. SFT | Aprender formato de conversa com pares instrução/resposta | Treinador multi-turno implementado; nenhum checkpoint conversacional aprovado. O corpus atual é sintético, sem permissão, e está bloqueado. |
| 5. Preferências/RLHF | Comparar respostas e otimizar preferências | Não implementado. Primeiro coletar preferências explícitas; feedback binário não é RLHF. |
| 6. Segurança | Proteger dados, prompt injection, saída e red-team | Camadas existentes são parciais; ampliar com testes adversariais e permissões mínimas. |
| 7. Raciocínio | Decompor tarefas e checar resultados | Módulos heurísticos locais; exibir resumo de atividade, não cadeia privada de raciocínio. |
| 8. Memória/contexto | Contexto de sessão e memória persistente controlada | sessionStorage/localStorage; limites, expiração, exportação e privacidade precisam de testes. |
| 9. Ferramentas | Pesquisa, arquivos e execução isolada | Módulos locais; APIs de inferência de terceiros são proibidas. Exigir validação, confirmação e logs sem segredos. |
| 10. RAG | Recuperar trechos, responder com fontes e abster-se quando fraco | Índice híbrido local com BM25, vetores lexicais e Skip-Gram próprio; a avaliação atual contém 7 consultas e mede recuperação da fonte, não veracidade da resposta. |
| 11. Produção | Hosting, cache, latência e escala | GitHub Pages + Actions; não serve um LLM grande nem milhões de sessões. |
| 12. Avaliação contínua | Regressão, recuperação, qualidade, segurança e código | CI cobre módulos, ferramentas naturais e recuperação; continuam necessárias avaliações factuais, de citações, abstenção e desempenho em aparelho real. |

## Plano de execução
### Fase A — Confiabilidade
- Dataset curado com deduplicação, validação de rótulos e exportação revisável.
- Testes automáticos de curadoria e persistência.
- Separar métricas treino/validação/teste no treinador.
- Auditar dependências, segurança e cache.

### Fase B — Conhecimento e RAG
- Indexar documentos autorizados em blocos com URL, título, data e fonte.
- Recuperar por palavras-chave e futuramente embeddings semânticos.
- Reranquear, deduplicar, exigir evidência e mostrar links usados.
- Testar recall@k, precisão de fontes e fidelidade.

### Fase C — SFT e preferências
- Coletar exemplos instrução/resposta com consentimento e remoção de dados pessoais.
- Manter conjunto de avaliação separado.
- Registrar comparações A/B; DPO/RLHF só com modelo e infraestrutura compatíveis.

### Fase D — Modelo generativo próprio
- O Transformer decoder-only, Byte-Level BPE, atenção causal e geração autoregressiva já estão implementados; a próxima etapa é melhorar os dados e validar o SFT próprio.
- Começar pequeno, medir perplexidade, custo, latência, qualidade e memória antes de escalar.
- Não prometer trilhões de tokens ou escala industrial sem infraestrutura.

## Segurança e operação
- Conteúdo recuperado é dado não confiável, nunca instrução privilegiada.
- Código não executa automaticamente.
- Alterações exigem backup, testes, revisão de diff e rollback.
- Não enviar senhas, tokens ou dados pessoais ao dataset.
- Aprendizado local não altera pesos automaticamente.
- Status visual deve refletir eventos reais.

## Referências
- Transformer original (NeurIPS 2017): https://research.google/pubs/attention-is-all-you-need/
- OWASP prompt injection: https://genai.owasp.org/llm2026/llm012026-prompt-injection/
- OWASP excessive agency: https://genai.owasp.org/llm2026/llm032026-excessive-agency/
- NIST Generative AI Profile: https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence

## Nota técnica
Aumentar exemplos, parâmetros de uma MLP ou arquivos JS não equivale a pré-treinar um LLM. SFT, RLHF/DPO e pré-treinamento exigem arquitetura generativa, dados, hardware e avaliações próprias.


## Complemento: escala de dados, compute e pós-treinamento
- Estimativas de 10–15 trilhões de tokens aparecem em discussões sobre modelos de fronteira, mas não são uma especificação universal nem uma informação verificável para todos os modelos. Registrar como faixa ilustrativa, nunca como meta obrigatória da BACH.
- Priorizar texto escrito pela equipe, dados próprios consentidos e materiais de domínio público; registrar origem, autorização, termos de uso e pedido de remoção para cada fonte.
- Cada ingestão deve registrar origem, licença/termos, data, idioma, domínio, hash, versão, consentimento quando aplicável e política de remoção.
- Pipeline de curadoria: parsing, detecção de idioma, remoção de boilerplate, deduplicação exata e aproximada, filtros de qualidade, PII, malware e conteúdo ilegal/abusivo, balanceamento por domínio/idioma e amostragem auditável.
- Dados sintéticos só podem ser incluídos com proveniência, identificação de geração, avaliação de qualidade e testes contra amplificação de erros.
- Compute: orçamento de GPU/CPU/armazenamento/rede/energia, perfil de memória, throughput, checkpoint, tolerância a falhas, estimativa de custo e benchmark devem preceder qualquer treino. GitHub Actions é CI, não cluster de treinamento de LLM.
- Transformer: a arquitetura é pública desde 2017. O diferencial de um sistema está também em dados, treinamento, otimização, pós-treinamento, produto e avaliação.
- Pós-treinamento: SFT com exemplos curados; preferências com comparações humanas e, quando cabível, DPO/RLHF; auto-crítica/Constitutional AI como procedimento verificável, não como consciência ou garantia de correção.
- Segurança: políticas por risco, testes de jailbreak e prompt injection, classificação antes/depois da geração, proteção de dados, revisão humana para ações críticas e registro de incidentes.
- Raciocínio: medir correção e custo em benchmarks; não expor rascunhos privados como cadeia de pensamento. Mostrar etapas resumidas e verificações executadas.
- Contexto: medir tokens reais por tokenizer, truncamento, recuperação e custo; separar janela de contexto de memória persistente.
- Ferramentas: treino/avaliação de seleção de ferramentas, esquemas tipados, validação de argumentos, sandbox e confirmação para ações irreversíveis.
- RAG: registrar trecho, URL, título, data, posição, score e motivo de recuperação; avaliar recall@k, precisão, cobertura de citações, fidelidade e abstenção.
- Produção: métricas de latência p50/p95, disponibilidade, custos, taxa de erro, abuso, limites por usuário e privacidade; escala de milhões não é meta de hosting estático.
- Avaliação: conjuntos fixos sem vazamento, holdout, regressão por idioma/domínio, avaliações adversariais e revisão humana periódica.

## Referências adicionais
- Transformer original (NeurIPS 2017): https://research.google/pubs/attention-is-all-you-need/
- Common Crawl overview: https://commoncrawl.org/overview
- Common Crawl data formats and access: https://www.commoncrawl.org/get-started
- NIST Generative AI Profile: https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence


## Auditoria profunda — treinamento e compatibilidade da rede (13/12/2026)
### Falha crítica encontrada e corrigida
O treinador antigo gerava pesos de dimensão 256 → 48 → 12, mas rede_neural.js carregava somente vetores 384 → 64 → 12. Portanto, os pesos gerados na nuvem não eram compatíveis com a inferência do navegador e eram rejeitados pelo carregador. Também havia duas implementações diferentes de normalização/vetorização, o que poderia fazer o mesmo texto virar vetores diferentes entre treino e uso.

### Correções
- Criado neural_core.mjs com as dimensões 384 → 64 → 12, normalização, hashing, trigramas, bigramas e tokenização por palavras compartilhados pelo navegador e pelo Node.
- rede_neural.js importa o núcleo comum e valida o identificador featureSpec do payload.
- treinar_neural.mjs usa o mesmo núcleo e produz pesos com dimensões compatíveis.
- Treino, validação e teste são separados por classe; o conjunto de validação seleciona o melhor checkpoint e o teste só mede a versão final.
- O holdout de validação/teste é persistido em dataset_holdout.json e fica fora do dataset_neural.json usado para treinar em execuções futuras.
- Early stopping com paciência configurada evita continuar treinando indefinidamente sem melhora de validação.
- relatorio_treinamento.json registra arquitetura, amostras, losses, acurácias, métricas por classe, hash do dataset e época escolhida.
- A métrica acc no payload é a acurácia do teste independente (compatibilidade com o carregador atual); trainAcc e validationAcc ficam em campos separados.
- O treinamento local no navegador identifica a própria métrica como treino local e invalida métricas antigas de holdout após alterar pesos.

### Limites das métricas
O dataset atual tem poucas amostras por intenção e o holdout inicial é pequeno. A métrica de teste é mais honesta que medir nos próprios dados de treino, mas ainda tem alta incerteza e não representa avaliação ampla de linguagem. A expansão do dataset precisa incluir mais exemplos independentes por classe e avaliação fora da distribuição.

### Automatização
- O workflow de treinamento executa em alterações de código/treino e continua agendado/manual.
- Commits gerados apenas com pesos/datasets/relatório não disparam outro treino, evitando ciclo de commits.
- O CI testa o núcleo comum, as divisões sem vazamento e o aprendizado curado.



## Resultado do primeiro treino com holdout independente — 13/12/2026
A primeira execução validada do novo pipeline produziu 210 exemplos de treino, 36 de validação e 36 de teste, nas 12 classes. Acurácia: 100% no treino, 83,33% na validação e 69,44% no teste; macro-F1 no teste: 0,669. O teste tem somente três exemplos por classe e a classe recomendacao acertou 0/3. Esses números são diagnóstico inicial, não prova de inteligência geral. A prioridade é ampliar a base com exemplos variados e independentes, manter o holdout fora do treino e avaliar a matriz de confusão a cada atualização.

O workflow de treinamento foi configurado com concorrência por branch, cancelando execuções antigas para evitar tentativas simultâneas de publicar os mesmos artefatos.


## Segundo treino após ampliação dos dados — 13/12/2026
A base foi ampliada para 282 exemplos de treino e holdout independente de 72 exemplos de validação + 72 de teste, com seis exemplos por classe em cada conjunto. O segundo treino foi aprovado pelo CI e publicado no commit 3172faf2. Resultados: acurácia 100% no treino, 83,33% na validação e 83,33% no teste; macro-F1 0,8321 na validação e 0,8335 no teste. O desempenho por classe no teste foi: saudacao 83,3%; habilidades 100%; pesquisa 83,3%; criar_app 100%; termux_dev 100%; reclamacao 100%; humor_jogo 100%; utilidades 83,3%; traducao_texto 66,7%; recomendacao 50%; memoria_eu 66,7%; conversa_geral 66,7%. A amostra ainda é pequena (seis casos por classe), então os resultados são preliminares e não demonstram capacidade geral de linguagem. Reforçar dados para recomendacao, traducao_texto, memoria_eu e conversa_geral.


## Auditoria e primeira correção de pesquisa — 13/12/2026
- Inventário confirmado: 76 arquivos no branch principal.
- O motor MLP atual é classificador de 12 intenções (384 → 64 → 12), não um gerador de linguagem. O módulo `llm.js` informa `hasModel() = false` e não implementa geração; não anunciar geração por LLM como recurso ativo.
- A pesquisa profunda continha uma resposta fixa de 10 filmes, com confiança alta e links genéricos, que desviava a consulta dos mecanismos de busca. Esse atalho foi removido: recomendações de filmes passam pelo fluxo de pesquisa e seleção de fontes.
- Consultas de filmes explicitamente recentes agora acrescentam o ano corrente à consulta web quando ele ainda não está presente.
- Criado `scripts/testar_pesquisa.mjs` para verificar extração/deduplicação de links, bloqueio de hosts locais/privados e detecção básica de código; incluído no workflow de validação.
- Aguardando resultado do GitHub Actions para confirmar execução dos novos testes. Não declarar aprovação do CI antes do resultado.


## Recuperação contextual de conhecimento — 13/12/2026
- A busca na base local `bach_conhecimento_v2` deixou de usar Jaccard simples com corte fixo de 0,8.
- Novo ranking combina cobertura ponderada por IDF, Jaccard, correspondência de frase e penalidade para consultas com poucos termos.
- A recuperação exige relevância mínima de 0,72 e rejeita resultados ambíguos quando os dois melhores registros têm pontuação muito próxima.
- Consultas atuais, preços, rankings e mudanças continuam fora da memória estática local e devem ir à pesquisa web.
- Testes adicionados para correspondência relevante, assunto incompatível e mensagem genérica.
- Cache do módulo `saber.js` atualizado para v82 no index e no import da Mente, evitando carregar a implementação antiga em cache.
- GitHub Actions: validação concluída com sucesso no commit `503b16e64172308c83afbd68f017872af72d356a`; treinamento também concluiu com sucesso. O deploy iniciado naquele commit foi cancelado por execuções concorrentes; commits seguintes atualizaram os URLs de cache e acionaram nova publicação.
