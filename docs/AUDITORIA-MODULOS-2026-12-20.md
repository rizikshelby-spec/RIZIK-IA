# Auditoria estrutural e de integração dos módulos BACH AI

**Snapshot-base auditado:** `main` em `2b19b73a288a7573abeee2c10e46783d1b78d1bf` (20/12/2026).  
**Branch de correção:** `audit/integracao-cerebro-rag-fallback-2026-12-20`.

## Escopo

- O inventário Git do snapshot contém 192 arquivos.
- O catálogo de `registry.js` contém 42 departamentos únicos.
- O roteador possui 18 handlers diretos. Os outros departamentos representam capacidades compostas, rotas do orquestrador ou módulos auxiliares; não são modelos conversacionais independentes.
- `scripts/validar_bach.mjs` verifica sintaxe dos arquivos JavaScript, JSON, scripts inline e imports locais.
- O novo `scripts/auditar_modulos.mjs` mapeia os 42 departamentos, confere os pontos de entrada e percorre os imports alcançáveis a partir de `index.html`. A auditoria foi integrada ao workflow geral.
- O mapa de testes agora contém entradas únicas para os 42 departamentos, sem IDs duplicados ou ausentes. Há testes especializados para os motores centrais e um smoke test complementar que toca 30 verificações de capacidades auxiliares. Esse mapa indica associação a um teste; não certifica que cada função, fornecedor externo ou combinação de módulos foi exaustivamente validada.
- Na última auditoria geral concluída antes da expansão final da matriz, foram alcançados 66 arquivos a partir do ponto de entrada, 44 arquivos de entrada mapeados e 18 handlers diretos. O relatório da execução atual será a fonte de verdade para os números posteriores.

## Achados

1. **RAG semântico:** na versão-base, a função de busca descartava qualquer trecho sem termo literal coincidente antes de considerar a similaridade neural. A branch permite recuperação semântica somente com cobertura mínima do vocabulário da consulta e limiar neural explícito. A saída distingue `semantic`, `hybrid` e `lexical`, e os testes incluem documentos semanticamente próximos e distratores genéricos.
2. **Separação cognitiva:** a geração continua em `BACHCognition.respond()`, condicionada ao modelo conversacional aprovado. A nova `BACHCognition.retrieve()` consulta RAG e memória sem chamar o gerador e apresenta evidências originais em vez de fingir uma síntese neural.
3. **Fallback:** quando nenhum módulo produz resposta, a interface agora tenta recuperação local com critérios explícitos e memória relevante; só então se abstém. Nenhum modelo externo é acionado.
4. **Memória:** os testes cobrem deduplicação, enriquecimento com resultado, filtragem de dados sensíveis, recuperação seletiva e continuidade após reconstruir o acesso ao armazenamento.
5. **Checkpoint e publicação:** `artifacts/bach-chat/status.json` permanece com `published: false`. O checkpoint-base ONNX e seus pesos não são alterados nem promovidos ao chat.

## Limites que permanecem

A auditoria estrutural confirma que cada departamento catalogado possui pelo menos um ponto de entrada alcançável. O smoke test complementar verifica rotas locais de personalidade, saúde/bem-estar, estudos, ferramentas Dev, Termux/criação de apps, sandbox (detecção de intenção, sem execução), voz (configuração), central de erros ADM, evolução ADM, segurança, editor ADM sem credencial, conversão de texto, arquivos, autocorreção, revisão de português, fusão de estilo, práticas, histórico, sabedoria avançada, automação (roteiro local), utilidades, Gerenciador de Diálogo, Auto-Reparo, Conversa (charada/debate) e guardas de entrada do Buscador de Mídia. O teste de mídia não simula coleta de sites nem comprova disponibilidade de YouTube/GitHub/serviços externos; saúde é cálculo educativo; o smoke test não é revisão humana de qualidade.
Ainda faltam provas específicas para execução real de cada fluxo de entretenimento/música, integrações remotas e todas as combinações entre departamentos. Portanto, “mapeado” não equivale a “aprovado integralmente”. O relatório distingue cobertura associada de aprovação funcional.

O arquivo `auto_reparador.js` aparece no inventário, mas a busca de referências no snapshot não encontrou um consumidor ativo. Foi preservado; não foi excluído sem uma análise de dependência e impacto adicional.

## Critério de conclusão

A branch só poderá ser considerada pronta para integração após o workflow geral, o teste do site e a validação do núcleo generativo terminarem sem regressões. O benchmark conversacional é um gate separado. Esta auditoria não autoriza publicar o modelo de chat nem alterar os pesos do núcleo próprio.
