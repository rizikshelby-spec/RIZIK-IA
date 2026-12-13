# BACH AI — Auditoria e roteiro dos 100 critérios

Data da auditoria inicial: 13/12/2026  
Branch de trabalho: `bach/evolucao-categorias-devstudio-2026-12`  
Regra: `main` permanece intacta até revisão e aprovação explícita.

## Como ler os estados

- **PARCIAL**: existe alguma implementação, mas faltam cobertura, testes, garantias ou integração.
- **NÃO IMPLEMENTADO**: não há evidência suficiente de implementação funcional no repositório.
- **INFRAESTRUTURA FUTURA**: exige serviços, hardware ou operação que GitHub Pages/Actions não fornecem.
- **AUDITAR**: precisa de inspeção e teste dedicado antes de declarar estado.
- Nenhum item vira **CONCLUÍDO** só por existir um botão, nome de módulo ou descrição na interface.

## Diagnóstico geral

A BACH atual é um aplicativo próprio com módulos, regras, memória local, pesquisa, ferramentas, OCR/voz e uma MLP classificadora de intenções (384→64→12). Ela **não é ainda um LLM generativo próprio**: não há Transformer autoregressivo, pré-treinamento de linguagem, SFT ou RLHF/DPO executados no modelo. O DevStudio está em fase inicial de análise estática e não executa projetos.

## Auditoria dos 100 pontos

### Dados (1–10)

| # | Critério | Estado inicial | Próxima ação verificável |
|---:|---|---|---|
| 1 | Volume massivo (trilhões de tokens) | INFRAESTRUTURA FUTURA | Não perseguir trilhões antes de provar qualidade em corpus pequeno autorizado; estimar tokens, custo e hardware. |
| 2 | Diversidade de fontes (web, livros, código, papers, fóruns) | PARCIAL | Separar fontes de consulta online de corpus de treino; registrar licença e cobertura por domínio. |
| 3 | Deduplicação avançada | PARCIAL | Medir duplicatas exatas e aproximadas no dataset; adicionar relatório de colisões. |
| 4 | Filtragem de qualidade (remover spam e lixo) | PARCIAL | Definir regras reproduzíveis e amostra revisada por humanos. |
| 5 | Filtragem de conteúdo tóxico/perigoso/ilegal | PARCIAL | Criar política por risco e testes de falsos positivos/negativos. |
| 6 | Balanceamento multilíngue | PARCIAL | Medir idioma real por conjunto e ampliar avaliação em português antes de escalar. |
| 7 | Dados sintéticos gerados por outros modelos | NÃO IMPLEMENTADO | Só adicionar com proveniência, licença/termos, revisão e marcação de origem. |
| 8 | Atualização contínua dos dados | PARCIAL | Criar ingestão versionada, revisão e rollback; não misturar atualização de busca com treino automático. |
| 9 | Rastreamento de proveniência | PARCIAL | Cada amostra deve ter fonte, licença, data, idioma, hash e status de consentimento/remoção. |
| 10 | Gestão de direitos autorais/licenciamento | PARCIAL | Bloquear ingestão sem licença/termos claros e manter mecanismo de remoção. |

### Arquiteturas diferentes (11–20)

| # | Critério | Estado inicial | Próxima ação verificável |
|---:|---|---|---|
| 11 | Transformer clássico (atenção total) | NÃO IMPLEMENTADO | Prototipar modelo causal pequeno apenas após benchmark, tokenizer e orçamento. |
| 12 | Mixture of Experts (MoE) | NÃO IMPLEMENTADO | Não adotar antes de existir Transformer e evidência de gargalo computacional. |
| 13 | State Space Models (Mamba/S4) | NÃO IMPLEMENTADO | Fazer comparação experimental com baseline causal, não substituir por moda. |
| 14 | Atenção esparsa | NÃO IMPLEMENTADO | Só avaliar quando contexto e custo de atenção forem gargalos medidos. |
| 15 | Modelos híbridos (Transformer + recorrência) | NÃO IMPLEMENTADO | Pesquisa experimental futura; exige baseline e métrica comum. |
| 16 | Mixture of Depths | NÃO IMPLEMENTADO | Futuro experimento após modelo generativo estável. |
| 17 | Arquiteturas multimodais nativas | PARCIAL | Hoje há ferramentas separadas de OCR/voz/mídia; falta encoder/treino multimodal conjunto. |
| 18 | Difusão aplicada a texto | NÃO IMPLEMENTADO | Experimental; prioridade baixa frente a modelo causal e avaliação. |
| 19 | Abordagens neuro-simbólicas | PARCIAL | Regras e módulos locais existem; formalizar interfaces e testes de consistência. |
| 20 | Recuperação de informação nativa no modelo | PARCIAL | Há RAG/pesquisa externos; medir recuperação e fidelidade antes de integração mais profunda. |

### Pré-treinamento e otimização (21–30)

| # | Critério | Estado inicial | Próxima ação verificável |
|---:|---|---|---|
| 21 | Scaling laws calibradas | NÃO IMPLEMENTADO | Executar pilotos controlados variando dados/parâmetros/compute e registrar curvas. |
| 22 | Estabilidade de treino em larga escala | PARCIAL | Treino MLP é automatizado; estabilidade de grande escala não foi demonstrada. |
| 23 | Otimizadores avançados | PARCIAL | Auditar implementação e comparar AdamW/alternativas em benchmark repetível. |
| 24 | Precisão mista | NÃO IMPLEMENTADO | Avaliar BF16/FP16 somente em infraestrutura compatível e medir degradação. |
| 25 | Paralelismo entre milhares de GPUs/TPUs | INFRAESTRUTURA FUTURA | Exige cluster distribuído e orçamento; não cabe em GitHub Actions. |
| 26 | Curriculum learning | NÃO IMPLEMENTADO | Testar ordenação por dificuldade em experimento controlado. |
| 27 | Tokenização eficiente | PARCIAL | Encoder atual usa hashing de palavras e n-gramas; não é tokenizer subword. |
| 28 | Escalonamento de contexto no treino | NÃO IMPLEMENTADO | Depende de Transformer generativo e tokenizer. |
| 29 | Checkpointing robusto | PARCIAL | Há artefatos e publicação de pesos; implementar retomada atômica de checkpoints de treino. |
| 30 | Eficiência energética | NÃO IMPLEMENTADO | Registrar kWh/tempo/custo por experimento antes de otimizar. |

### Pós-treinamento e alinhamento (31–40)

| # | Critério | Estado inicial | Próxima ação verificável |
|---:|---|---|---|
| 31 | SFT de alta qualidade | NÃO IMPLEMENTADO | Criar dataset de demonstrações separado do classificador de intenção. |
| 32 | RLHF | NÃO IMPLEMENTADO | Exige modelo generativo, preferências humanas e infraestrutura de otimização. |
| 33 | RLAIF | NÃO IMPLEMENTADO | Só depois de avaliar qualidade e vieses do gerador de feedback. |
| 34 | DPO | NÃO IMPLEMENTADO | Exige pares de preferência e modelo generativo compatível. |
| 35 | Constitutional AI | PARCIAL | Há regras/políticas; falta protocolo de crítica/revisão testado e medido. |
| 36 | Red teaming contínuo | PARCIAL | Criar corpus adversarial versionado e rodar em cada release. |
| 37 | Mitigação de vieses | PARCIAL | Criar avaliação por idioma/domínio e revisão humana; não presumir neutralidade. |
| 38 | Recusa calibrada | PARCIAL | Testar recusas corretas, excessivas e ausentes por categoria de risco. |
| 39 | Calibração de confiança | PARCIAL | Temperature scaling ajustado apenas na validação; ECE/Brier/NLL medidos em teste separado. A calibração só é aceita para o timestamp/featureSpec/splitVersion dos pesos atuais; falta novo treino/publicação dos pesos e acompanhamento de drift temporal. |
| 40 | Consistência de tom em conversas longas | PARCIAL | Criar testes multi-turn e de conflito entre contexto antigo/novo. |

### Raciocínio (41–50)

| # | Critério | Estado inicial | Próxima ação verificável |
|---:|---|---|---|
| 41 | Chain-of-thought | PARCIAL | Exibir explicações resumidas e verificáveis, sem depender de rascunho privado não auditável. |
| 42 | Auto-verificação | PARCIAL | O roteador neural agora pode se abster por confiança baixa, margem top-1/top-2 insuficiente ou valor inválido. Isso só verifica a decisão de intenção; ainda faltam verificadores determinísticos para matemática, JSON, código e citações. |
| 43 | Planejamento em múltiplas etapas | PARCIAL | Medir conclusão de tarefas multi-etapas, falhas e recuperação. |
| 44 | Raciocínio matemático robusto | PARCIAL | Benchmark independente de matemática com cálculo exato e casos-limite. |
| 45 | Raciocínio causal | NÃO IMPLEMENTADO | Criar tarefas causais específicas; não confundir correlação com causalidade. |
| 46 | Correção de erro no meio da resposta | PARCIAL | Adicionar validação antes de finalizar e testes de autocorreção. |
| 47 | Raciocínio contrafactual | NÃO IMPLEMENTADO | Criar conjunto de avaliação com cenários “e se” e gabarito. |
| 48 | Decomposição de problemas complexos | PARCIAL | Melhorar plano, dependências, critérios de conclusão e revisão por etapa. |
| 49 | Tempo de pensamento adaptativo | PARCIAL | Definir níveis por complexidade e medir custo/ganho, sem simular progresso. |
| 50 | Generalização para situações novas | NÃO DEMONSTRADO | Avaliar em conjunto fora da distribuição; não inferir de treino ou holdout pequeno. |

### Memória e contexto (51–60)

| # | Critério | Estado inicial | Próxima ação verificável |
|---:|---|---|---|
| 51 | Janelas de contexto muito grandes | AUDITAR | Medir limite real do app, truncamento e custo; não anunciar centenas de milhares sem teste. |
| 52 | Atenção eficiente em contexto longo | NÃO IMPLEMENTADO | Depende de modelo generativo com atenção/contexto longo. |
| 53 | Memória entre sessões | PARCIAL | Há memória local, saneamento do armazenamento legado, proveniência, histórico curto de correções, tombstones persistentes e testes de recarga/portabilidade por backup. Ainda não há sincronização transacional entre dispositivos nem criptografia ponta a ponta. |
| 54 | Recuperação seletiva de memórias | PARCIAL | BM25 com orçamento global, amostragem distribuída de documentos longos, aviso de amostragem, avaliação Recall@k/Precision@k/MRR/nDCG e alerta heurístico de instruções suspeitas. Ainda falta benchmark humano real, reranking e avaliação de fidelidade/citações. |
| 55 | Esquecimento controlado | PARCIAL | Tombstones persistentes para fatos, exemplos aprendidos, notas e campos do perfil; backups antigos são bloqueados e a exclusão falha fechado se não puder ser persistida. Testes cobrem recarga, portabilidade, backup acima do teto e quota. Limite atual: 1.000 marcadores; ainda faltam expiração por regra, limpeza em todas as cópias externas/logs e UI de gerenciamento. |
| 56 | Resumo automático de conversas antigas | PARCIAL | Auditar compressão e fidelidade dos resumos. |
| 57 | Personalização sem vazamento entre usuários | AUDITAR | Testar isolamento de armazenamento e dados em dispositivos/sessões diferentes. |
| 58 | Resolução de conflitos entre memórias | PARCIAL | Fatos user_explicit são protegidos contra sobrescrita silenciosa por backup conflitante; origem, timestamp, histórico curto, lista de conflitos e diagnóstico agregado sem conteúdo pessoal ficam disponíveis. Falta resolução semântica entre chaves/entidades diferentes e UI de revisão. |
| 59 | Controle do usuário sobre memória | PARCIAL | Comandos permitem esquecer respostas ensinadas, fatos, notas e campos do perfil; as exclusões são registradas para impedir ressurreição por backups antigos. Ainda faltam painel visual de revisão, exportação seletiva e confirmação granular de categorias. |
| 60 | Privacidade por padrão | PARCIAL | Memória e telemetria filtram PII/credenciais em múltiplos campos; URLs da nuvem rejeitam IPs literais, rede local, credenciais e portas alternativas. A validação do hostname não impede DNS rebinding e ainda requer validação no backend, minimização/retention e auditoria real. |

### Ferramentas e agentes (61–70)

| # | Critério | Estado inicial | Próxima ação verificável |
|---:|---|---|---|
| 61 | Function calling confiável | PARCIAL | Tipar esquemas, validar argumentos e testar entradas malformadas. |
| 62 | Orquestração de ferramentas em sequência | PARCIAL | Medir sucesso, ordem, timeout e estado parcial de cada etapa. |
| 63 | Tratamento de falhas de ferramenta | PARCIAL | Padronizar timeout, retry limitado, fallback e mensagem de erro. |
| 64 | Navegação web em tempo real | PARCIAL | Há pesquisa online multi-motores; melhorar evidências, datas e citações. |
| 65 | Execução de código | PARCIAL | Existe executor/preview no navegador; não equivale a sandbox de SO isolado. |
| 66 | Integração com serviços externos | PARCIAL | Token GitHub limitado à sessão do navegador, expiração automática em até 2 horas, remoção de cópias persistentes antigas, revogação por /ghsair e recomendação de fine-grained PAT limitado ao repositório. Ainda falta backend/GitHub App para manter credenciais fora do JavaScript da página; sessionStorage continua acessível a scripts same-origin/XSS. |
| 67 | Agentes autônomos de longa duração | NÃO IMPLEMENTADO | Exige persistência de tarefas, limites, watchdog e aprovação humana. |
| 68 | Verificação antes de ações irreversíveis | PARCIAL | Exclusão de arquivos tem confirmação com expiração e correspondência exata do nome/ID; treinamento produz artefato para revisão humana; sessão ADM não é restaurada por flag local; roteador nega ações ADM sem modoCriador === true. Ainda falta confirmação unificada, auditoria de cada publicação e autorização server-side. |
| 69 | Colaboração entre múltiplos agentes | PARCIAL | Existem módulos/clones declarados; medir independência e qualidade, não contar nomes. |
| 70 | Protocolos padronizados (MCP) | AUDITAR | Confirmar compatibilidade real com protocolo, ferramentas e permissões. |

### Multimodalidade (71–80)

| # | Critério | Estado inicial | Próxima ação verificável |
|---:|---|---|---|
| 71 | Entendimento de imagens | PARCIAL | OCR e metadados existem; avaliar compreensão visual além do texto extraído. |
| 72 | Geração de imagens | AUDITAR | Confirmar se há gerador próprio funcional ou apenas integração externa. |
| 73 | Entendimento de áudio/voz | PARCIAL | Há reconhecimento de voz do navegador; testar sotaques, ruído e precisão. |
| 74 | Geração de voz natural | PARCIAL | TTS agora confirma desbloqueio por evento real, protege contra eventos duplicados, timeout e callbacks antigos; limita filas/textos longos com aviso falado. Qualidade e permissão ainda dependem do navegador/OS e precisam de teste no Safari/iOS e Android. |
| 75 | Entendimento de vídeo | PARCIAL | Leitura de mídia/OCR de quadros; não equivale a compreensão temporal completa. |
| 76 | Documentos complexos | PARCIAL | Leitura de arquivos existe; avaliar tabelas, gráficos, fórmulas e PDFs longos. |
| 77 | Raciocínio cruzado entre modalidades | NÃO DEMONSTRADO | Criar testes que cruzem imagem/áudio/texto e verifiquem consistência. |
| 78 | Código a partir de descrição visual | PARCIAL | OCR/geração de app são peças separadas; medir conversão de UI em código. |
| 79 | OCR manuscrito | AUDITAR | Testar conjunto manuscrito próprio; não presumir qualidade por OCR impresso. |
| 80 | Tradução multimodal | PARCIAL | Fluxos de voz/texto existem separadamente; testar pipeline ponta a ponta. |

### Infraestrutura e eficiência (81–90)

| # | Critério | Estado inicial | Próxima ação verificável |
|---:|---|---|---|
| 81 | Servidores de baixa latência | PARCIAL | Medir p50/p95 por região e separar latência local/remota. |
| 82 | Quantização | NÃO IMPLEMENTADO | Só após existir modelo generativo; comparar qualidade e memória. |
| 83 | Destilação | NÃO IMPLEMENTADO | Exige professor/estudante generativos e avaliação equivalente. |
| 84 | KV-cache | NÃO IMPLEMENTADO | Depende de Transformer autoregressivo com cache de atenção. |
| 85 | Balanceamento para milhões de usuários | INFRAESTRUTURA FUTURA | GitHub Pages não oferece backend de inferência escalável. |
| 86 | Moderação em tempo real | PARCIAL | Há filtros e guardas locais; criar testes de cobertura e latência. |
| 87 | Monitoramento de abuso | PARCIAL | Auditar logs, minimização de dados, alertas e resposta a incidentes. |
| 88 | Billing/controle de uso | AUDITAR | Confirmar limites e custos de cada API/serviço; não cobrar sem consentimento. |
| 89 | Redundância/tolerância a falhas | PARCIAL | Há fallback/auto-reparo; testar falhas reais e recuperação sem corrupção. |
| 90 | Escalabilidade geográfica | INFRAESTRUTURA FUTURA | Requer backend distribuído, observabilidade e política de residência de dados. |

### Avaliação, segurança e ética (91–100)

| # | Critério | Estado inicial | Próxima ação verificável |
|---:|---|---|---|
| 91 | Benchmarks diversos | PARCIAL | Ampliar testes de intenção para matemática, código, idioma, segurança e multimodalidade. |
| 92 | Interpretabilidade | PARCIAL | MLP permite inspeção limitada; criar ferramentas de análise de erro/atribuição sem alegar explicação completa. |
| 93 | Auditorias externas | NÃO IMPLEMENTADO | Planejar revisão independente antes de produção de alto impacto. |
| 94 | Transparência sobre limitações | PARCIAL | Manter este documento e alinhar rótulos da interface ao estado real. |
| 95 | Políticas de uso aceitável | PARCIAL | Publicar política clara e testável para abuso, dados e ações externas. |
| 96 | Proteção de menores/vulneráveis | AUDITAR | Fazer revisão específica de fluxos, privacidade e respostas de risco. |
| 97 | Prevenção de desinformação/deepfakes | PARCIAL | Reforçar proveniência, contexto, rotulagem e verificação de mídia. |
| 98 | Watermarking | NÃO IMPLEMENTADO | Pesquisar padrões aplicáveis; não prometer detecção infalível. |
| 99 | Supervisão humana contínua | PARCIAL | Definir fila de revisão, critérios de escalonamento e trilha de auditoria. |
| 100 | Retreinamento/atualização permanentes | PARCIAL | Criar releases versionadas, avaliação antes/depois, rollback e changelog. |

## Ordem de execução recomendada

1. **Confiabilidade e segurança imediatas**: testes de integração, memória/privacidade, validação de ferramentas, CSP, dependências e claims da interface.
2. **Dados e avaliação**: proveniência/licença, deduplicação mensurável, benchmark por classe, holdout maior e red team.
3. **DevStudio**: anexos múltiplos (integração inicial feita), diretórios/ZIP seguro, relatórios exportáveis, diff revisável e sandbox real fora do navegador.
4. **RAG**: chunks, metadados, reranking, citações e avaliação recall@k/fidelidade/abstenção.
5. **Modelo generativo próprio**: tokenizer, baseline Transformer pequeno, pré-treino autorizado, SFT e avaliação de preferências; só escalar após demonstrar ganhos.
6. **Infraestrutura**: servir inferência, observabilidade, limites, redundância e custos; só então estudar MoE, quantização, KV-cache e distribuição.

## Regras de conclusão

Um critério só pode mudar para **CONCLUÍDO** quando houver:
- implementação identificável no repositório;
- testes automatizados relevantes;
- métrica/critério de aceitação documentado;
- revisão de segurança e privacidade quando aplicável;
- validação do CI e, para interface, teste manual em dispositivo;
- registro em `tudotxt`.

Não remover funcionalidades por preferência estética. Remover somente após comprovar duplicidade, inutilidade, quebra ou risco, com diff e rollback disponíveis.


### Limites atuais de memória e esquecimento (13/12/2026)

- O limite de 1.000 tombstones é intencionalmente fail-closed: quando cheio, uma nova exclusão não apaga o valor; a operação falha e informa que não foi possível registrar a exclusão.
- Um backup que traga mais de 1.000 marcadores é recusado como transação inteira, evitando descartar silenciosamente exclusões antigas.
- A portabilidade de exclusões depende de exportar/importar um backup que contenha os tombstones. Isso não é sincronização automática entre dispositivos.
- Os timestamps dependem do relógio dos dispositivos; relógios desalinhados podem afetar a comparação de versões. A solução futura deve usar versão monotônica/identificador de evento ou política de conflito explícita.
- Tombstones impedem a reimportação a partir de backups abrangidos, mas não apagam cópias antigas fora do fluxo, logs remotos, exportações ou dados retidos por terceiros.
- A proveniência de notas e exemplos é registrada como user_explicit/imported_backup/legacy. Não existe ainda política de validade por tipo de fato; por isso a busca não rotula itens como “atuais” ou “não obsoletos”.
- Filtros de PII são heurísticos; podem gerar falsos positivos e falsos negativos. Não equivalem a garantia de anonimização.


### Limites atuais de autorização ADM e credenciais GitHub (13/12/2026)

- O modo ADM é volátil: recarregar/fechar a página encerra a sessão e exige autenticação novamente. A antiga flag bach_creator_v1 é removida e nunca mais usada como prova de autenticação.
- O roteador central exige modoCriador === true para comandos de alternância de módulos e rollback. Ausência de contexto é tratada como não autorizado.
- O token configurado em /ghconfig fica no sessionStorage da aba, expira em até 2 horas e é removido por /ghsair. A opção de persistência local foi removida; versões antigas deixam a cópia em localStorage ser eliminada.
- sessionStorage NÃO é cofre: scripts executados na mesma origem, inclusive XSS, ainda podem lê-lo. A senha/hash local do ADM também é uma barreira de interface no cliente, não um sistema de identidade de servidor.
- Permissão efetiva de gravação é concedida pelo GitHub ao token. Usar Fine-grained PAT com somente acesso ao repositório necessário e Contents: Read and write; não conceder administração, Actions ou outros repositórios sem necessidade. Para proteção robusta, migrar a escrita para backend/GitHub App com credencial server-side e autorização no servidor.
- Testes automatizados validam negação por padrão, flag legada, token em sessionStorage, remoção de localStorage, rejeição do antigo sufixo fixo, logout/revogação e falha de sessionStorage.
