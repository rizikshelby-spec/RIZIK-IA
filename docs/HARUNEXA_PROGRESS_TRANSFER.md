# Transferência de resultados HARUNEXA → BACH AI

Data: 18/12/2026

Este documento registra no repositório BACH os resultados técnicos já obtidos no projeto HARUNEXA e separa o que está comprovado do que ainda precisa ser integrado ou avaliado. Não substitui o código da BACH nem importa dados privados.

## 1. Identidade e preservação da BACH

- Repositório: `rizikshelby-spec/RIZIK-IA`.
- Aplicação: BACH AI, com interface principal em `index.html` e cérebro local em `brain.js`.
- O módulo exporta `RizikBrain`.
- A chave de memória local `rizik_brain_v1` deve ser preservada.
- Não apagar nem migrar automaticamente o histórico ou a memória existentes.
- A BACH tem recursos próprios de memória em camadas, pesquisa, ferramentas e interface. A integração de um motor externo/local deve ser aditiva, com fallback, e não substituir essas capacidades.

## 2. Resultados técnicos transferidos da HARUNEXA

### Integração do modelo
- A HARUNEXA foi conectada a um serviço Qwen3-0.6B quantizado Q4_K_M.
- O gateway atual usa o modelo `Qwen3-0.6B-Q4_K_M`, contexto 1.024 tokens e limite de saída de 128 tokens.
- O endpoint de serviço documentado é `https://harunexa-qwen3-rizik.onrender.com`.
- O site HARUNEXA é `https://rizikloop-creator.github.io/HARUNEXA/`.
- O modelo é pequeno e tem limites de raciocínio, contexto e velocidade. Em avaliação anterior, uma conta simples (12+13) foi respondida incorretamente como 15; portanto não declarar matemática geral validada.
- O serviço Render Free tem 512 MB de RAM e CPU compartilhada. O GGUF Qwen3-1.7B Q4_K_M (~1,28 GB) não cabe nesse serviço. A troca de modelo exige infraestrutura compatível e benchmark antes de qualquer ativação.

### Correções de confiabilidade já implementadas no projeto HARUNEXA
- Identificadores de requisição e proteção de idempotência para evitar processamento duplicado.
- Retentativas limitadas em falhas transitórias de servidor ocupado.
- Recuperação de respostas concluídas quando a conexão do navegador falha.
- Proteção para manter uma única inferência simultânea no servidor de baixa memória.
- O gateway e a interface foram ajustados para comunicar erros de forma mais clara.
- A fila de inferência e o tratamento completo de repetição na interface tiveram alterações adicionais preparadas em branches/PRs; não considerar tudo publicado sem confirmar o estado de cada PR.

### Treinamento e dados
- Foi mesclada a proteção de duplicatas e isolamento de famílias de origem antes de criar divisões de treino/validação/teste (HARUNEXA PR #40).
- A auditoria privada de 240 registros encontrou uma única família de origem e uma única família de autoria. Os registros ficaram pendentes de revisão humana; não são elegíveis para treino.
- Os diálogos V4 revisados/aprovados não comprovam independência de autoria/origem nem, por si só, direitos de treinamento.
- O intake de contribuições exige evidência de direitos/consentimento, mas não concede autorização automática para treinamento, embeddings ou RAG.
- SFT permanece bloqueado até diversidade real por origem/autoria, direitos documentados, revisão humana e avaliação independente.
- Nenhum corpus privado, conversa privada, consentimento ou conteúdo restrito deve ser copiado para este repositório público.

## 3. Melhorias que devem ser incorporadas à BACH

1. **Camada de motor desacoplada:** separar interface, cérebro local `RizikBrain`, motor gerador e ferramentas. O motor Qwen deve ser opcional e substituível por configuração, sem remover a resposta local/fallback.
2. **Fila e proteção de concorrência:** impedir duas gerações simultâneas no mesmo motor quando o hardware não suportar. Enfileirar com limite e apresentar estado compreensível.
3. **Idempotência:** cada envio deve ter request ID estável. Uma repetição deve reutilizar o mesmo ID para evitar duas gerações e duas mensagens iguais.
4. **Retry explícito e limitado:** oferecer “Tentar novamente” apenas para falhas transitórias; preservar o texto original e não duplicar a pergunta no histórico.
5. **Timeouts e erros tipados:** distinguir ocupado, indisponível, timeout, resposta inválida e erro permanente; não apresentar “Load failed” como diagnóstico final.
6. **Streaming opcional:** quando o servidor suportar, mostrar tokens progressivamente; manter modo não-stream como fallback. Não simular streaming.
7. **Status real do motor:** separar “site carregado”, “servidor acessível”, “modelo pronto” e “geração habilitada”. Não mostrar conectado apenas por uma resposta HTTP genérica.
8. **Persistência compatível:** manter `rizik_brain_v1`, histórico e memória; adicionar migrações versionadas e backup/exportação antes de qualquer mudança de esquema.
9. **Segurança do navegador:** validar URLs e anexos, limitar tamanho, evitar inserir conteúdo remoto como HTML não confiável e manter cálculos em parser seguro sem `eval`.
10. **Avaliação antes de trocar o cérebro:** medir qualidade em português, aderência à instrução, coerência, matemática, código, latência até primeiro token, tokens/s e estabilidade em múltiplos turnos.

## 4. Plano de integração seguro

### Fase A — estabilizar a BACH atual
- Auditar o fluxo real de envio, renderização, histórico, memória e pesquisa em `index.html` e `brain.js`.
- Corrigir bugs isoladamente, mantendo as chaves e interfaces públicas existentes.
- Criar testes de regressão para memória, histórico, mensagens longas, UTF-8, falhas de rede e cliques repetidos.

### Fase B — adaptador opcional de geração
- Criar um adaptador independente para endpoint compatível com Chat Completions.
- Timeout, request ID, fila, retry limitado e cancelamento cooperativo.
- O adaptador não deve alterar `RizikBrain` nem assumir controle de memória/histórico.
- Não apontar a BACH para o endpoint HARUNEXA até validar CORS, contrato HTTP, autenticação/abuso, limites e estabilidade.

### Fase C — avaliação comparativa
- Comparar BACH local/fallback e modelos candidatos com o mesmo conjunto público de prompts.
- Não usar o benchmark privado selado.
- Registrar resultados e limitações, sem declarar aprovação com base em um único teste.

### Fase D — ativação opcional
- Só ativar novo motor após testes e autorização explícita.
- Manter opção de desligar o motor e voltar ao comportamento anterior.
- Nunca substituir checkpoint ou memória automaticamente.

## 5. Estado deste commit

Este commit transfere documentação, resultados e decisões de engenharia para o repositório BACH. Ele não altera o modelo, não inicia treinamento, não troca o motor principal e não afirma que as melhorias do gateway HARUNEXA já estão executando na BACH. A implementação precisa ser feita e validada em mudanças separadas.
