# Arquitetura de evolução da BACH AI
Versão do plano: 1.0 — 13/12/2026

## Princípio
A BACH continua sendo o produto e a identidade principal. Não declarar que a MLP atual é um LLM/Transformer. O motor presente no repositório é uma MLP de classificação de intenções (256 entradas, 48 unidades ocultas, 12 classes), complementada por regras, módulos, memória e pesquisa.

## As 12 camadas e o estado real

| Camada | Objetivo | Implementação/limite atual |
|---|---|---|
| 1. Dados e curadoria | Dados diversos, limpos, deduplicados, licenciados e avaliados | Dataset pequeno de intenções. Novo módulo permite exemplos locais revisáveis; ainda não há corpus de pré-treino em escala. |
| 2. Arquitetura | Tokenização, embeddings, Transformer/atenção, parâmetros | MLP hash de palavras/bigramas/trigramas; não é Transformer nem tokenizer subword. Transformer é fase separada, com benchmark e hardware. |
| 3. Pré-treinamento | Prever próximo token em grandes corpora | Não implementado. Requer corpus autorizado, tokenizer, modelo autoregressivo, GPUs e avaliação. |
| 4. SFT | Aprender formato de conversa com pares instrução/resposta | Não implementado no modelo. Começar com demonstrações curadas e divisão treino/validação/teste. |
| 5. Preferências/RLHF | Comparar respostas e otimizar preferências | Não implementado. Primeiro coletar preferências explícitas; feedback binário não é RLHF. |
| 6. Segurança | Proteger dados, prompt injection, saída e red-team | Camadas existentes são parciais; ampliar com testes adversariais e permissões mínimas. |
| 7. Raciocínio | Decompor tarefas e checar resultados | Módulos heurísticos locais; exibir resumo de atividade, não cadeia privada de raciocínio. |
| 8. Memória/contexto | Contexto de sessão e memória persistente controlada | sessionStorage/localStorage; limites, expiração, exportação e privacidade precisam de testes. |
| 9. Ferramentas | Pesquisa, arquivos, execução isolada, APIs | Vários módulos locais; exigir validação, sandbox, confirmação e logs sem segredos. |
| 10. RAG | Recuperar trechos, responder com fontes e abster-se quando fraco | Pesquisa multi-motores existe; evoluir para chunks, metadados, relevância e citações rastreáveis. |
| 11. Produção | Hosting, cache, latência e escala | GitHub Pages + Actions; não serve um LLM grande nem milhões de sessões. |
| 12. Avaliação contínua | Regressão, recuperação, qualidade, segurança e código | Validador estático existe; acrescentar unidade e benchmarks. Acurácia de treino não mede generalização. |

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
- Definir tokenizer subword, Transformer decoder-only, embeddings posicionais, atenção causal e geração autoregressiva.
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
- Transformers fine-tuning: https://huggingface.co/docs/transformers/main/training
- TRL (SFT, DPO, reward modeling): https://huggingface.co/docs/trl/index
- Sentence Transformers semantic search: https://www.sbert.net/examples/sentence_transformer/applications/semantic-search/README.html
- RAG evaluation: https://huggingface.co/learn/cookbook/rag_evaluation
- OWASP prompt injection: https://genai.owasp.org/llm2026/llm012026-prompt-injection/
- OWASP excessive agency: https://genai.owasp.org/llm2026/llm032026-excessive-agency/
- NIST Generative AI Profile: https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence

## Nota técnica
Aumentar exemplos, parâmetros de uma MLP ou arquivos JS não equivale a pré-treinar um LLM. SFT, RLHF/DPO e pré-treinamento exigem arquitetura generativa, dados, hardware e avaliações próprias.


## Complemento: escala de dados, compute e pós-treinamento
- Estimativas de 10–15 trilhões de tokens aparecem em discussões sobre modelos de fronteira, mas não são uma especificação universal nem uma informação verificável para todos os modelos. Registrar como faixa ilustrativa, nunca como meta obrigatória da BACH.
- Fontes de corpus possíveis: Common Crawl, livros licenciados ou domínio público, código com licença compatível, papers e fóruns conforme termos e direitos aplicáveis.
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
- Hugging Face TRL: https://huggingface.co/docs/trl/main/index
- NIST Generative AI Profile: https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence
