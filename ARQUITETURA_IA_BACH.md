# Arquitetura de evolução da BACH AI
Versão do plano: 1.0 — 13/12/2026

## Princípio
A BACH continua sendo o produto e a identidade principal. Não declarar que a MLP atual é um LLM/Transformer. O motor presente no repositório é uma MLP de classificação de intenções (384 entradas, 64 unidades ocultas, 12 classes), com vetor de características compartilhado entre navegador e treinador, complementada por regras, módulos, memória e pesquisa.

## As 12 camadas e o estado real

| Camada | Objetivo | Implementação/limite atual |
|---|---|---|
| 1. Dados e curadoria | Dados diversos, limpos, deduplicados, licenciados e avaliados | Dataset pequeno de intenções. Novo módulo permite exemplos locais revisáveis; ainda não há corpus de pré-treino em escala. |
| 2. Arquitetura | Tokenização, embeddings, Transformer/atenção, parâmetros | MLP hash de palavras/bigramas/trigramas com encoder compartilhado em neural_core.mjs; não é Transformer nem tokenizer subword. Transformer é fase separada, com benchmark e hardware. |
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


## Auditoria de implementação e correção de cache ESM — 13/12/2026

### Estado verificado no código
- `index.html` inicializa a aplicação por um carregador de módulos; `registry.js` roteia habilidades; `base.js` monta/importa/exporta backups e pacotes de arquivos, não inicializa o chat.
- `llm.js` é atualmente uma camada de configuração/identificação: `hasModel()` retorna `false` e `generate()` lança erro. Não apresentar esse arquivo como um gerador de texto funcional.
- `neural_core.mjs` e `rede_neural.js` implementam uma MLP classificadora de intenções com dimensões 384 → 64 → 12. Isso não é um Transformer nem um LLM autoregressivo.
- `arquivos.js` oferece armazenamento IndexedDB/localStorage e recuperação textual BM25. Não foi confirmada busca vetorial ou RAG híbrido.
- A síntese de fala está em `voz.js`; o reconhecimento usa `SpeechRecognition`/`webkitSpeechRecognition` no `index.html`. Não foram encontradas chamadas a `getUserMedia` ou `RTCPeerConnection` na busca de código realizada.
- Histórico e dados locais usam armazenamento do navegador. Não foi comprovada criptografia em repouso; não prometer isso sem implementação e teste.

### Segurança: achados e decisão
- A política CSP de `index.html` permite `unsafe-inline`, `unsafe-eval` e `wasm-unsafe-eval`; também há CSS/JavaScript inline e um script Tesseract carregado por CDN sem SRI visível no HTML.
- `executor_sandbox.js` usa iframe com atributo `sandbox`, `srcdoc` e `new Function` para executar JavaScript somente por solicitação explícita. Remover permissões CSP sem redesenhar e testar essa fronteira pode interromper o preview/executor.
- Nesta alteração, a CSP e o executor não foram modificados. A migração segura exige primeiro externalizar scripts/estilos, avaliar o isolamento do executor e executar testes de regressão no Safari/iOS e desktop.
- Filtros de palavras não são defesa suficiente contra prompt injection. Dados vindos de pesquisa, arquivos e páginas devem permanecer dados não confiáveis; permissões e validação devem ser aplicadas no código que executa ferramentas.

### Correção aplicada: identidade de módulos ESM
- URLs diferentes do mesmo módulo podem criar instâncias distintas de ESM, separando variáveis de módulo, estado e memória em runtime.
- Padronizadas as referências explícitas de módulos locais em `?v=84` nos arquivos listados no registro `tudotxt`.
- `scripts/validar_bach.mjs` agora recolhe as versões de cache ESM usadas em arquivos JS/MJS/HTML e falha se encontrar mais de uma versão.
- A regra verifica specifiers locais relativos com extensão JS/MJS e versão explícita; não altera URLs externas ou cache-busting de outros recursos.

### Limites da verificação
- Esta auditoria foi estática via conteúdo do repositório e resultados de CI; não equivale a teste manual do app publicado no iPhone/Safari.
- A correção de cache reduz o risco de instâncias duplicadas, mas não comprova por si só todas as funcionalidades de chat, vídeo, voz, pesquisa ou memória.


### Correção após primeira execução do CI
- O CI apontou referências remanescentes `?v=78` em `mente.js`, importando `saber.js` e `conhecimento.js` com identidade ESM diferente da interface.
- Ambos os imports foram alinhados a `?v=84`; o validador global permanece responsável por impedir divergências futuras.


## Testes estáticos de segurança — 13/12/2026
- Adicionado `scripts/testar_seguranca_estatica.mjs` para proteger o caminho de renderização de mensagens, validação de links, atributos de sandbox e validação da origem/ID das mensagens do iframe.
- O teste também reporta como alertas conhecidos a CSP principal com `unsafe-inline`/`unsafe-eval` e o carregamento de Tesseract por CDN sem SRI explícito. Esses pontos não são declarados corrigidos: exigem migração separada e testes reais do executor e da interface.
- O CI executa o teste junto à validação sintática, teste de curadoria e teste da rede neural.


## Evolução do planejador e testes de continuidade — 13/12/2026
- \`planning.js\` deixou de usar uma resposta-base idêntica para qualquer objetivo; agora classifica pedidos de diagnóstico, IA, software, estudo, pesquisa ou plano geral.
- Cada categoria fornece etapas diferentes, critério de conclusão e primeira ação verificável.
- Restrições explícitas (celular, baixo custo, iniciante, urgência, offline e segurança/privacidade) são detectadas e refletidas no plano.
- O planejador não inventa prazos, preços nem resultados; o modo simples continua disponível.
- Adicionados testes automatizados de diálogo: resolução de opções por nome, prevenção de loop após fallback e retorno à pilha de assuntos.
- Adicionados testes automatizados do planejador por domínio e de restrições, executados pelo CI.


## Privacidade do aprendizado remoto — consentimento explícito (13/12/2026)
- A configuração de um endpoint HTTPS em nlu_neural.js não autoriza mais o envio de eventos por si só.
- O envio remoto exige consentimento explícito armazenado localmente no aparelho (bach_cloud_consent_v1), ativado por /nuvem consentir e revogado por /nuvem revogar.
- /nuvem status informa se o endpoint está configurado e se o envio está autorizado. /nuvem off remove endpoint e consentimento.
- Alterar o endpoint revoga o consentimento anterior; cada aparelho precisa consentir separadamente.
- Antes do POST, são avaliados os campos de entrada, intenção e motivo. São bloqueados padrões detectáveis de e-mail, CPF, telefone, senha, token e credenciais de administração.
- O consentimento é uma preferência local do navegador, não uma garantia absoluta de anonimização nem prova de conformidade legal. Padrões de detecção podem falhar; o serviço remoto também deve minimizar retenção e acesso aos dados recebidos.
- treinar_neural.mjs continua aceitando dados remotos apenas pelo segredo CLOUD_KEY configurado no ambiente do GitHub Actions e por URL HTTPS. Essa rota de treinamento é distinta dos eventos enviados pelo navegador.


## Avaliação do raciocínio estruturado — 13/12/2026
- Novo teste cobre comparação com abstenção quando faltam dados, restrições de baixo custo/iniciante, diagnóstico técnico, planejamento e preservação de blocos de código.
- A avaliação é de comportamento de regras/raciocínio local; não mede capacidade generativa de LLM nem substitui benchmark amplo com anotação humana.


## Validação defensiva de previsões NLU — 13/12/2026
- O roteador passou a validar a previsão antes de despachar uma intenção neural.
- São rejeitados: estrutura ausente/malformada, rótulo não pertencente às 12 intenções, confiança não numérica, NaN/Infinity, confiança fora de [0,1] e confiança abaixo do limiar 0,78.
- O limiar funcional foi mantido; a alteração evita decisões baseadas em saídas inválidas sem afirmar que melhora a acurácia do modelo.
- Adicionado \`scripts/testar_roteamento.mjs\` e execução no CI.


### Falha de armazenamento no consentimento
- A gravação e remoção da preferência de consentimento agora retornam estado de sucesso/falha.
- Se localStorage bloquear uma alteração, o módulo mantém o envio bloqueado na sessão e a interface informa que a preferência não pôde ser persistida.
- O teste de privacidade simula falha de armazenamento tanto ao autorizar quanto ao revogar; nos dois casos, nenhum novo evento é enviado.


## Controles da memória persistente — 13/12/2026
- Adicionados comandos \`/memoria status\`, \`/memoria limpar\`, \`/memoria confirmar\` e \`/memoria cancelar\`.
- A limpeza da memória central exige duas etapas, expira após dois minutos e é cancelada se outro comando for enviado no intervalo.
- A limpeza remove perfil, fatos, respostas ensinadas, sinônimos, notas, tópicos e estado curto do diálogo mantidos em \`brain.js\`.
- Histórico de conversas, arquivos/documentos e exemplos curados de outros módulos não são apagados por essa operação; cada armazenamento permanece separado.
- O status informa que esses dados ficam em localStorage/sessionStorage e não são criptografados em repouso. Não afirmar criptografia antes de implementar e validar uma solução compatível com recuperação/backup.
- Novo teste automatizado cobre solicitação, cancelamento, confirmação sem pedido, confirmação válida e escopo exato da exclusão.

- A rotina de exclusão verifica se a gravação do estado vazio foi concluída. Se localStorage estiver indisponível/quota excedida, restaura o estado ativo anterior e informa que a exclusão não foi confirmada.


## Interação em linguagem natural — etapa 1
Foi adicionado `interpretador_natural.js`, uma camada determinística e conservadora para reduzir a necessidade de comandos visíveis iniciados por barra em tarefas comuns. Ela reconhece pedidos inequívocos de ajuda, status/limpeza/confirmar/cancelar memória, nova conversa, copiar chat, histórico, informações da BACH, ajuste de profundidade e auditoria.
O `index.html` preserva a mensagem original na interface e usa a intenção adaptada apenas no roteamento interno. A limpeza de memória continua protegida por confirmação; código, mensagens longas, entradas multilinha, comandos já existentes e pedidos ambíguos não são reescritos.
O teste `scripts/testar_interpretador_natural.mjs` foi incluído no workflow e o validador exige o novo módulo.
Limite importante: esta etapa é um adaptador determinístico, não um LLM generativo. A BACH ainda precisa de um motor próprio de linguagem natural mais robusto, com avaliação e execução de ferramentas tipadas.


### Ampliação do escopo e integridade da limpeza de memória
- Após confirmar a exclusão central, a interface também limpa o contexto persistente do módulo \`mente.js\` e reinicia o estado do \`gerenciador_dialogo.js\`.
- O reset da Mente remove texto/contexto temporário, mídia referenciada, tema, tópicos, vocabulário aprendido localmente e pasta ativa; não remove o índice de arquivos \`bach_arquivos_v1\` nem documentos do IndexedDB.
- O reset DST exige sucesso ao gravar no sessionStorage. Se qualquer reset auxiliar falhar, a interface informa limpeza parcial; não afirma que tudo foi apagado.
- Testes cobrem falha de gravação em localStorage e sessionStorage, restauração do estado anterior e preservação do índice de arquivos.


## RAG local com proveniência de evidências — 13/12/2026
- A busca BM25 local passou a devolver ID do documento, origem, nome, pasta, tipo, data, índice/total do trecho, score BM25, cobertura da consulta, correspondência de frase e termos encontrados.
- Frases exatas recebem um bônus limitado de ranking; chunks muito semelhantes do mesmo arquivo são deduplicados para não preencher os resultados com trechos sobrepostos.
- \`/rag\` e o modo Documentos mostram a fonte local e os metadados de recuperação, identificando o conteúdo como evidência recuperada, não como resposta final ou verificação independente.
- A busca continua lexical/BM25; não há embeddings ou busca vetorial nesta etapa.
- Novo teste verifica ordenação de fonte relevante, proveniência, correspondência exata e abstenção quando não há evidência.


## Primeiro componente do futuro modelo generativo próprio — tokenizer BPE
- Adicionado \`tokenizador_bpe.mjs\`, tokenizer byte-level BPE determinístico, sem bibliotecas ou modelos externos.
- Começa com 256 IDs de byte e reserva PAD/BOS/EOS; merges são aprendidos apenas a partir do corpus fornecido explicitamente.
- Suporta português com acentos, emojis, texto desconhecido e código por ser byte-level; encode/decode deve preservar exatamente o texto original.
- Inclui limites de corpus/entrada/vocabulário, validação da ordem dos merges e serialização JSON segura.
- Não gera texto, não possui pesos neurais e não é apresentado como LLM. É infraestrutura para um futuro decoder-only Transformer.
- Novo teste cobre determinismo, round-trip, compressão de padrões repetidos, UTF-8, código, emojis, serialização e dados malformados.


## Núcleo de inferência Decoder-only — protótipo de referência
- Adicionado \`transformer_decoder.mjs\`: embeddings de token/posição, atenção multi-head causal, LayerNorm, feed-forward GELU, projeção de logits e geração autoregressiva.
- Implementação CPU de referência com limites conservadores de parâmetros, contexto, camadas e tamanho do checkpoint.
- Checkpoints têm formato/versionamento e validação de dimensões, NaN/Infinity, valores extremos e ordem das camadas.
- A geração normal recusa checkpoints não treinados; somente testes podem usar \`allowUntrained: true\`.
- Não existe pipeline de backpropagation/otimizador, conjunto de pesos treinados ou integração no chat. O status da BACH continua informando que não há LLM generativo carregado.
- Novo teste verifica logits finitos, máscara causal contra vazamento de tokens futuros, contexto anterior, serialização, geração determinística e bloqueio de checkpoint não treinado.


## Curadoria local do corpus de pré-treinamento
- Adicionado \`scripts/preparar_corpus_bach.mjs\`: valida registros com origem, URL opcional, licença explicitamente aprovada, revisão de dados pessoais e idioma; rejeita segredos/PII evidente; deduplica texto normalizado.
- Divide por \`sourceDocumentId\`, garantindo que chunks do mesmo documento permaneçam no mesmo conjunto de treino, validação ou teste.
- A separação é determinística pela seed e gera hashes por partição, hash do dataset e manifesto de proveniência.
- Não baixa dados, não envia conteúdo a serviços remotos e não altera pesos. O CLI recebe JSONL local e escreve train/validation/test, manifesto e rejeitados.
- Novo teste cobre consentimento/licença, PII, segredos, URL insegura, duplicatas, splits sem vazamento e determinismo.


### Endurecimento da operação de curadoria
- Limite de 128 MB para o texto agregado do corpus e 160 MB para o JSONL de entrada.
- IDs de registro/documento precisam usar formato identificador seguro; IDs repetidos são rejeitados.
- Relatório de rejeição guarda somente SHA-256 do ID, não o identificador bruto.
- Hashes do corpus e de cada partição incluem texto, IDs, origem, licença, idioma e URL, permitindo detectar alteração de proveniência.
- Saída criada em diretório temporário e publicada por rename atômico; diretórios já existentes são recusados para impedir sobrescrita acidental.


## Tokenização do corpus sem vazamento de validação/teste
- Adicionado \`scripts/tokenizar_corpus_bach.mjs\`.
- O BPE é ajustado exclusivamente em uma amostra determinística da partição \`train\`, agrupada por documento e limitada em bytes.
- Validação e teste são apenas codificados com o tokenizer já ajustado; nunca participam do treino de merges.
- São gerados tokenizer versionado, três arquivos JSONL de IDs de token e manifesto com hashes, tamanho do vocabulário, documentos usados para ajuste e contagem de tokens por partição.
- Saída atômica e sem sobrescrita.
- Novo teste confere round-trip de cada split, determinismo e separação entre ajuste e avaliação.


## Otimizador AdamW para o futuro treinamento do modelo
- Adicionado \`otimizador_adamw.mjs\`: momentos de primeira/segunda ordem, correção de bias, weight decay desacoplado, exclusão opcional de bias/norm e clipping global de gradiente.
- O update pré-calcula e valida todos os tensores antes de alterar qualquer parâmetro; NaN/Infinity ou overflow abortam sem avançar o passo.
- Estado do otimizador pode ser serializado/restaurado para checkpoints reproduzíveis.
- Este módulo não calcula gradientes nem treina o Transformer sozinho. A retropropagação e a ligação ao decoder continuam pendentes.
- Novo teste cobre atualizações numéricas, clipping, decaimento, atomicidade e restauração do estado.


## Pesquisa web — fusão de motores e ranking com consenso (13/12/2026)
- Novo módulo `fusao_pesquisa.mjs` normaliza URLs, remove fragmentos e parâmetros de rastreamento conhecidos, deduplica resultados equivalentes e combina listas dos motores com Reciprocal Rank Fusion (RRF).
- A fusão preserva provedores e posições originais para auditoria e aplica um limite de concentração por hostname, preenchendo resultados restantes sem perder cobertura.
- `saber.js` usa a fusão antes da filtragem temática e adiciona um bônus de consenso limitado ao ranking lexical; consenso não substitui correspondência com a pergunta nem valida a veracidade.
- `scripts/testar_fusao_pesquisa.mjs` cobre canonicalização, bloqueio de URLs inválidas, deduplicação, consenso entre motores e diversidade de hosts; o teste está no CI.
- Recomendações genéricas de filmes deixaram de usar uma lista fixa com confiança alta sem pesquisa ao vivo; agora seguem o caminho de recuperação de fontes.
- Limites: os motores atuais continuam sendo Yahoo BR, Bing e DuckDuckGo, com BBC Brasil para notícias. Não são 100 buscadores independentes. RRF melhora a combinação de rankings, mas não comprova exatidão nem independência editorial das fontes.


## Desempenho da pesquisa — cache de requisições (13/12/2026)
- Criado `cache_requisicoes.mjs`: cache em memória com TTL configurável, limite de 40 entradas e aproximadamente 1,5 milhão de caracteres, expiração preguiçosa e política LRU.
- Requisições simultâneas para a mesma URL compartilham uma única chamada em andamento (single-flight).
- `saber.js` reutiliza resultados de busca por 60 segundos, respostas de páginas do Jina por 4 minutos e demais respostas públicas por 5 minutos.
- Respostas HTTP malsucedidas, JSON inválido e respostas maiores que o limite não entram no cache. O cache não persiste entre sessões.
- Testes cobrem hit, expiração, concorrência, limites de memória e limpeza; integrados ao CI.
- Limitação: TTL reduz chamadas repetidas, mas não acelera a primeira consulta de uma URL nova; resultados atuais/notícias têm TTL curto para reduzir risco de desatualização.

## Pesquisa adaptativa — classificação e segunda consulta

- `pesquisa_adaptativa.mjs` classifica consultas em atualidade, comparação, tutorial, exata, ampla ou geral.
- A primeira busca é avaliada por quantidade de resultados, diversidade de domínios e cobertura lexical dos termos da pergunta.
- Uma segunda busca só é tentada quando a primeira apresenta sinais objetivos de insuficiência; a consulta complementar preserva o assunto e evita expandir consultas técnicas exatas.
- Consultas de atualidade podem receber o ano corrente; tutoriais e comparações recebem ajustes determinísticos apenas quando isso não duplica a formulação original.
- O consenso entre provedores é medido, mas não tratado como prova independente: mecanismos podem compartilhar índices e fontes.
- O teste `scripts/testar_pesquisa_adaptativa.mjs` cobre classificação, expansão conservadora e avaliação de qualidade.
- A pontuação é uma heurística inicial, não uma métrica de verdade. Deve ser calibrada com um conjunto de perguntas e relevância julgada; resultados ainda precisam passar pela filtragem, leitura das páginas e verificação de fontes.

## Interface conversacional BACH 8

- A interface recebeu uma camada visual mobile-first com melhor contraste, cartões de início, área de conversa mais ampla e compositor de mensagem adaptado a telas pequenas.
- O campo principal convida a conversar em linguagem natural; os exemplos iniciais não exigem sintaxe de comando.
- Ações frequentes de arquivos podem ser solicitadas em português natural: listar, abrir, pesquisar e remover por nome.
- Comandos antigos conhecidos continuam aceitos por compatibilidade, mas um comando desconhecido iniciado por `/` não bloqueia mais a conversa: o prefixo é removido e a frase segue pelo roteador normal.
- A interface não foi publicada na branch principal. As alterações permanecem na PR de desenvolvimento e precisam passar pela validação automatizada antes de qualquer publicação.

## Interface conversacional e comandos naturais

- A tela principal usa um layout mobile-first, com barra de modos horizontal e rolável, compositor de mensagem adaptado a telas pequenas, estados de foco acessíveis e respeito à preferência de movimento reduzido.
- O menu lateral e o menu de ferramentas oferecem acesso visível à ajuda, arquivos, histórico, anexos, pesquisa, auditoria e preferências sem exigir que o usuário memorize atalhos.
- A ajuda inicial e as respostas de capacidades foram reescritas para orientar por frases naturais, sem exemplos de comandos com barra.
- O roteador aceita pedidos naturais de ajuda e de raciocínio profundo; o módulo de raciocínio também aceita “mostre o status do raciocínio” e “analise profundamente …”.
- O modo +18 aceita linguagem natural para ativar, desativar e consultar status, mantendo a confirmação explícita de idade e a autodeclaração local.
- Atalhos antigos conhecidos continuam aceitos como compatibilidade, mas não são apresentados como a forma normal de uso.
- Testes cobrem ações naturais em arquivos, guia de ajuda, ausência de exemplos de barra em mensagens conversacionais e compatibilidade antiga do módulo de raciocínio.
