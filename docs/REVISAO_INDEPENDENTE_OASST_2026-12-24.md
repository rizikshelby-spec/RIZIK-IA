# Pacote de revisão independente — OASST PT-BR

**Estado:** pendente. Este documento organiza a análise humana; não é parecer, não concede permissão e não altera o manifesto.

## Regra de bloqueio

Os dois conjuntos permanecem em quarentena. No manifesto atual, `training_permission=false`, `commercial_use_allowed=false`, `legal_reviewed=false` e `independent_reviews_complete=false`. A licença reportada como Apache-2.0 e a autorização do proprietário não substituem as três revisões independentes por fonte.

Não importar conversas para SFT, não construir holdouts, não iniciar pré-treino/SFT/DPO e não modificar checkpoints com base neste pacote. Cada decisão deve ser tomada por revisor humano independente e vinculada ao SHA-256 exato do arquivo de origem.

## Identidade imutável das fontes

| Campo | OASST1 PT-BR | OASST2 PT-BR |
|---|---|---|
| ID | `OPENASSISTANT-OASST1-PTBR` | `OPENASSISTANT-OASST2-PTBR` |
| Página oficial | https://huggingface.co/datasets/OpenAssistant/oasst1 | https://huggingface.co/datasets/OpenAssistant/oasst2 |
| Revisão fixada | `fdf72ae0827c1cda404aff25b6603abec9e3399b` | `2816f8648c217d06f500f6033da32a8d643433c8` |
| Arquivo | `2023-04-12_oasst_ready.messages.jsonl.gz` | `2023-11-05_oasst2_ready.messages.jsonl.gz` |
| SHA-256 do arquivo exato | `286a6e9a5a413b3272ae9c0b5a20d327983dea1c24342ae28cb244a6da65185c` | `a9f240c4c77aa1378364f70d37e753c07ba284e247b019d700e1947a0e5da751` |
| Licença reportada | Apache-2.0 | Apache-2.0 |
| Data de captura registrada | 2026-12-20 | 2026-12-20 |

SHA-256 do manifesto agregado: `301ca177e035e91683e31cdfc7414197e81b76e231f7544a7083325f8d741697`.

Hashes dos artefatos processados, apenas para rastreabilidade e não como substitutos dos arquivos de origem:
- Conversas candidatas: `1e01b0e3932a3c5044e02024e7aa23d564ffe3eb95525b0e34a78d40f0b9c91d`.
- Pares de preferência: `52e29e9541925bacac051c6c06117b4cbb85be55767c96b7ca3fc0a0d0a76b48`.

## Escopo e números da importação

- 224.012 linhas lidas; 411 caminhos de conversa elegíveis; 1.038 mensagens elegíveis; 779 pares de preferência humana.
- OASST1: 209 caminhos, 506 mensagens elegíveis e 346 pares de preferência.
- OASST2: 202 caminhos, 532 mensagens elegíveis e 433 pares de preferência.
- Os pares de preferência permanecem em arquivo separado e não contam como conversas SFT.
- IDs individuais de usuários não foram exportados; clusters de autoria foram preservados; três redactions de e-mail foram registradas no relatório agregado.
- A análise de concentração de autoria é diagnóstica. Não autoriza escolher um limite apenas para satisfazer escala; famílias/componentes de autoria devem permanecer indivisíveis entre treino, validação e teste.

## Formulário de revisão por fonte

Preencher um bloco separado para cada revisão e para cada SHA-256. Usar pseudônimo de revisor e referência de evidência; não inserir nomes, e-mails ou dados pessoais de contribuidores no manifesto público.

### OASST1 — conteúdo

- Revisor pseudônimo: [preencher]
- Data da revisão: [preencher]
- Evidência/referência: [preencher]
- SHA-256 revisado: `286a6e9a5a413b3272ae9c0b5a20d327983dea1c24342ae28cb244a6da65185c`
- Independente do proprietário do projeto: [sim/não]
- Integridade da revisão/edição confirmada: [sim/não]
- Materiais de terceiros avaliados: [sim/não]
- Privacidade avaliada: [sim/não]
- Decisão: [approved / rejected / changes_required / pending]
- Justificativa e ressalvas: [preencher]

### OASST1 — direitos independentes

- Revisor pseudônimo: [preencher]
- Data da revisão: [preencher]
- Evidência/referência: [preencher]
- SHA-256 revisado: `286a6e9a5a413b3272ae9c0b5a20d327983dea1c24342ae28cb244a6da65185c`
- Independente do proprietário do projeto: [sim/não]
- Jurisdição brasileira considerada: [sim/não]
- Cadeia de direitos e licença verificadas: [sim/não]
- Treinamento e adaptação autorizados para este uso: [sim/não]
- Decisão: [approved / rejected / changes_required / pending]
- Justificativa e ressalvas: [preencher]

### OASST1 — uso comercial e distribuição

- Revisor pseudônimo: [preencher]
- Data da revisão: [preencher]
- Evidência/referência: [preencher]
- SHA-256 revisado: `286a6e9a5a413b3272ae9c0b5a20d327983dea1c24342ae28cb244a6da65185c`
- Independente do proprietário do projeto: [sim/não]
- Treinamento de modelo permitido: [sim/não]
- Uso comercial permitido: [sim/não]
- Distribuição de checkpoint permitida: [sim/não]
- Obrigações de atribuição/avisos identificadas: [preencher]
- Decisão: [approved / rejected / changes_required / pending]
- Justificativa e ressalvas: [preencher]

### OASST2 — conteúdo

- Revisor pseudônimo: [preencher]
- Data da revisão: [preencher]
- Evidência/referência: [preencher]
- SHA-256 revisado: `a9f240c4c77aa1378364f70d37e753c07ba284e247b019d700e1947a0e5da751`
- Independente do proprietário do projeto: [sim/não]
- Integridade da revisão/edição confirmada: [sim/não]
- Materiais de terceiros avaliados: [sim/não]
- Privacidade avaliada: [sim/não]
- Decisão: [approved / rejected / changes_required / pending]
- Justificativa e ressalvas: [preencher]

### OASST2 — direitos independentes

- Revisor pseudônimo: [preencher]
- Data da revisão: [preencher]
- Evidência/referência: [preencher]
- SHA-256 revisado: `a9f240c4c77aa1378364f70d37e753c07ba284e247b019d700e1947a0e5da751`
- Independente do proprietário do projeto: [sim/não]
- Jurisdição brasileira considerada: [sim/não]
- Cadeia de direitos e licença verificadas: [sim/não]
- Treinamento e adaptação autorizados para este uso: [sim/não]
- Decisão: [approved / rejected / changes_required / pending]
- Justificativa e ressalvas: [preencher]

### OASST2 — uso comercial e distribuição

- Revisor pseudônimo: [preencher]
- Data da revisão: [preencher]
- Evidência/referência: [preencher]
- SHA-256 revisado: `a9f240c4c77aa1378364f70d37e753c07ba284e247b019d700e1947a0e5da751`
- Independente do proprietário do projeto: [sim/não]
- Treinamento de modelo permitido: [sim/não]
- Uso comercial permitido: [sim/não]
- Distribuição de checkpoint permitida: [sim/não]
- Obrigações de atribuição/avisos identificadas: [preencher]
- Decisão: [approved / rejected / changes_required / pending]
- Justificativa e ressalvas: [preencher]

## Critério de conclusão

Somente atualizar os campos do manifesto depois de receber as seis decisões independentes, com evidência e hash correspondentes, e revisar qualquer ressalva. Qualquer decisão pendente, rejeição, hash divergente ou evidência ausente mantém `training_permission=false` e `commercial_use_allowed=false` para a fonte afetada.

Após as revisões: repetir auditoria de privacidade e proveniência, reavaliar os componentes de autoria, construir splits sem cruzamento de origem/autoria/tarefa/estrutura, medir a escala real e executar o preflight estrito. O pacote atual possui 411 conversas-base e, portanto, não alcança sozinho nem o mínimo de 500 conversas de treino, antes da reserva de validação e teste.

**Nenhum campo deste pacote representa uma aprovação.**