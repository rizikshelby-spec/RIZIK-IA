# Etapa 4 — SFT humano: correções, preparação e bloqueios (23/12/2026)

## Resultado executivo

O pipeline de SFT foi corrigido e a preparação humana ampliada foi executada com sucesso no GitHub Actions. Foram aproveitadas respostas preferidas por ranking humano, sem utilizar respostas rejeitadas. A base pré-treinada continua reprovada no benchmark de 31 casos; por isso, qualquer novo ajuste está explicitamente limitado a diagnóstico, sem publicação nem ativação.

## Dados humanos e autorização

Fontes elegíveis: OpenAssistant OASST1 e OASST2, revisões fixadas e registradas como Apache-2.0. O importador só aceita mensagens pt-BR revisadas positivamente, não excluídas, não sintéticas, liberadas para exportação e filtradas por moderação/PII; identificadores individuais são descartados.

O artefato OASST mais recente vem da execução 50897812635, artefato 17480800129. Contém 411 caminhos de conversa (1.038 mensagens elegíveis) e 779 pares de preferência humana. O preparador passou a converter somente a resposta escolhida por ranking humano em exemplos de uma troca user/assistant. Dos 779 pares, 306 trocas preferidas foram adicionadas; 345 foram descartadas porque a troca já existia no corpus conversacional e 128 por duplicação entre pares. Nenhuma resposta rejeitada foi usada (rejected_responses_used=0). O lote legado BACH-ORIGINAL-001, produzido por IA, continua proibido.

## Divisão sem vazamento

O preparador preserva os componentes inteiros por pergunta, origem, autoria, tarefa e estrutura. Após incluir as respostas preferidas e agrupar as famílias conectadas, a divisão externa foi de 572 conversas no conjunto de treino, 82 na validação externa e 63 no teste externo (717 no total). A divisão interna do treinador ainda reparte a parcela de treino por pergunta e pelas quatro famílias antes de otimizar pesos.

O fingerprint somente das mensagens humanas na parcela externa de treino é ac234e5c7c564720cd9dbb7204c1c0106479fa92008c33e55cdc2a0c25cadc83. O arquivo de preferências tem SHA-256 238f11e2f94ca5673cc50823e7d5f13fc3cc5d6a3059422395687c39a68906ca. Esses fingerprints identificam exatamente os sinais de treino usados e impedem que uma mudança de rótulo seja confundida com novos dados.

## Correções no preparo e na supervisão

- A classificação temática é recalculada usando apenas mensagens user/prompter; palavras presentes apenas na resposta não podem criar categoria.
- O relatório registra hashes independentes das mensagens em train/validation/test.
- Registra profundidade de diálogo e quantidade de conversas multi-turno.
- Mantém todos os turnos assistant e EOS sob a máscara supervisionada; mensagens do usuário e marcadores não recebem loss.
- A avaliação/teste externo nunca é copiado para a pasta SFT.
- O corpus conversacional continua disjunto do corpus de pré-treino.
- O gate de diversidade continua sem remover nem duplicar exemplos.

O conjunto externo de treino agora contém 486 conversas com 1 turno de usuário, 80 com 2 e 6 com 3 (86 multi-turno). As respostas preferidas adicionadas são exemplos de um turno; portanto, aumentam o sinal de resposta/instrução, mas não resolvem por si só a escassez de diálogos longos para continuidade. O SFT supervisiona todos os turnos existentes, sem inventar diálogos nem duplicar trocas.

## Ampliação de supervisão humana — execução 51264360885

A preparação real foi executada com sucesso antes de qualquer ajuste de pesos. O relatório registrou:
- 717 conversas/exemplos preparados;
- 572 treino externo, 82 validação externa e 63 teste externo;
- 306 respostas preferidas por ranking humano adicionadas;
- 0 respostas rejeitadas usadas;
- 86 conversas multi-turno no treino externo;
- auditoria de diversidade aprovada;
- pré-treino e SFT mantidos em trilhas distintas.

Categorias das respostas no treino externo: diálogo geral 382, tecnologia 51, ciências 41, escrita 61, jogos 33, matemática 34 e programação 62. O fingerprint das mensagens de treino é ac234e5c7c564720cd9dbb7204c1c0106479fa92008c33e55cdc2a0c25cadc83.

A mesma execução repetiu o benchmark dos três modelos preservados: base pré-SFT 0/31 (7/83 verificações), SFT EOS controle 0/31 (7/83) e SFT EOS ponderado 0/31 (8/83). Portanto, a base segue reprovada e qualquer novo SFT será apenas diagnóstico, não treinamento para produção.

Foram acrescentados dois verificadores determinísticos independentes: (1) o quality gate Python, que verifica contratos objetivos dos 31 casos (termos, padrões, formatos e condições); (2) o auditor JS de texto, que procura resposta vazia, sinais de encoding/idioma, repetição e colapso de caracteres. Eles não são dois modelos de IA nem juízes semânticos; nenhum substitui revisão humana. Na execução 51265003394, o auditor JS encontrou: base pré-SFT com alerta de sequência de caracteres travada em logic-002 (30/31 respostas sem alertas); SFT EOS controle com 31/31 respostas sem alertas textuais, embora tenha falhado em 0/31 casos objetivos; SFT EOS ponderado com resposta vazia em math-003 (30/31 respostas sem alertas). Isso demonstra que texto sem alertas não significa resposta correta.

## Resultado da base e dos SFTs anteriores

A base usada nos experimentos foi treinada a partir de 12 obras Gutenberg, com 2.215.296 parâmetros, contexto 220 e SHA-256 49db9a7366b1d8824ffdb7d94a600c1dabeedf30d624a2279b02658518b14007.

Benchmark independente antes do SFT:
- 0/31 casos aprovados;
- 8/83 verificações (9,64%);
- saídas em português sem inteligibilidade suficiente.

Os dois SFTs pareados sobre a mesma base e o mesmo dataset humano foram preservados no artefato 17474672248:
- controle EOS 1.0: 0/31 casos, 7/83 verificações (8,43%);
- peso EOS 4.0: 0/31 casos, 6/83 verificações (7,23%).

O peso EOS 4.0 aumentou a frequência de encerramento (14/31 contra 3/31), mas não melhorou respostas; as losses de validação/teste também ficaram ligeiramente piores. Não repetir EOS tuning como correção principal.

O dataset de treino anterior tem SHA-256 27d04345ed4d2d1821f67374779d92db08ace9c6a3d8205f6bb0e79e547ce903; sua proveniência aponta para o mesmo manifesto OASST, SHA ec9626fdafd579ce1464d583aeca10f2dfe19ad7d27f6444e6edd4184ee94fb3. O fingerprint das mensagens prova que a reclassificação de categorias não constitui dados novos. Por isso, repetir o mesmo SFT seria um treino duplicado sem novo sinal.

## Decisão e condição para executar novo SFT

A lista avaliacao/sft-bases-aprovadas.json continua vazia. Nenhuma base atual cumpre os critérios: continuação livre PT-BR aprovada, benchmark-base independente, revisão humana e hash de checkpoint exato. Foi preparado um workflow separado de SFT diagnóstico com as respostas humanas preferidas. Ele só poderá executar depois de validar os dados e os dois verificadores; o checkpoint resultante permanecerá published=false, production_eligible=false e chat_activated=false, mesmo que conclua tecnicamente.

Para liberar o próximo SFT será necessário:
1. uma base de pré-treino nova, com continuação PT-BR legível e coerente;
2. aprovação no benchmark-base de 31 casos e revisão humana;
3. mais diálogos humanos multi-turno autorizados, sem ampliar permissões por inferência;
4. holdouts independentes preservados;
5. autorização explícita e hash de base incluído na allowlist.

Nenhum checkpoint SFT foi promovido. Publicação e ativação continuam bloqueadas.
