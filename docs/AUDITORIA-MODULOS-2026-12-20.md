# Auditoria estrutural e de integração dos módulos BACH AI

**Snapshot-base auditado:** `main` em `2b19b73a288a7573abeee2c10e46783d1b78d1bf` (20/12/2026).  
**Branch de correção:** `audit/integracao-cerebro-rag-fallback-2026-12-20`.

## Escopo

- O inventário Git do snapshot contém 192 arquivos.
- O catálogo de `registry.js` contém 42 departamentos únicos.
- O roteador possui 19 handlers diretos. Os demais departamentos representam capacidades compostas, rotas do orquestrador ou módulos auxiliares; não são 42 modelos conversacionais independentes.
- `scripts/validar_bach.mjs` verifica sintaxe dos arquivos JavaScript, JSON, scripts inline e imports locais.
- O novo `scripts/auditar_modulos.mjs` mapeia os 42 departamentos, confere os pontos de entrada e percorre os imports alcançáveis a partir de `index.html`. A auditoria foi integrada ao workflow geral.
- A matriz `scripts/testar_matriz_42_modulos.mjs` declara exatamente um caso por ID do catálogo. O auditor compara os 42 IDs com `registry.js`, rejeitando ausências e duplicações. Na matriz ampliada, 42/42 departamentos têm um caso individual e um comportamento representativo exercitado. Os casos de entretenimento, música e GitHub usam provedores simulados para validar parsing, sanitização, filtros e fallback; Auto-Reparo cobre pré-processamento, consultas alternativas e saneamento de saída. Isso não afirma que todos os fluxos, fornecedores externos ou combinações de módulos foram exaustivamente validados.
- Na última auditoria geral concluída, foram alcançados 67 arquivos a partir de `index.html`, com 45 arquivos de entrada mapeados e 19 handlers diretos.

## Achados

1. **RAG semântico:** na versão-base, a função de busca descartava qualquer trecho sem termo literal coincidente antes de considerar a similaridade neural. A branch permite recuperação semântica somente com cobertura mínima de 0,80 do vocabulário da consulta e similaridade neural de pelo menos 0,80. Configurações do índice podem elevar esses pisos, mas não reduzi-los. A saída expõe contagem de termos conhecidos e cobertura calculada; os testes incluem sinônimos sem sobreposição lexical, OOV, consulta longa com apenas 2/4 termos conhecidos, configuração antiga permissiva e documentos genéricos/quase alinhados.
2. **Separação cognitiva:** a geração continua em `BACHCognition.respond()`, condicionada ao modelo conversacional aprovado. A nova `BACHCognition.retrieve()` consulta RAG e memória sem chamar o gerador e apresenta evidências originais em vez de fingir uma síntese neural.
3. **Fallback:** quando nenhum módulo produz resposta, a interface agora tenta recuperação local com critérios explícitos e memória relevante; só então se abstém. Nenhum modelo externo é acionado.
4. **Memória:** os testes cobrem deduplicação, enriquecimento com resultado, filtragem de dados sensíveis, recuperação seletiva e continuidade após reconstruir o acesso ao armazenamento.
5. **Checkpoint e publicação:** `artifacts/bach-chat/status.json` permanece com `published: false`. O checkpoint-base ONNX e seus pesos não são alterados nem promovidos ao chat.

## Resultado quantitativo da recuperação

Na avaliação de recuperação por fonte executada no CI, o índice publicado cobriu 7/7 fontes esperadas, sem fonte esperada ausente: Hit@1 = 1,00, Hit@5 = 1,00, Hit@10 = 1,00 e MRR = 1,00. O gate passou. A amostra contém apenas sete consultas e mede recuperação da fonte esperada, não correção factual, qualidade de síntese, cobertura ampla de intenções ou necessidade de abstenção. As regressões sintéticas adicionais verificam cobertura semântica, termos fora do vocabulário e rejeição de distratores.

## Limites que permanecem

A auditoria estrutural confirma que cada departamento catalogado possui pelo menos um ponto de entrada alcançável. A matriz funcional verifica exatamente um caso para cada ID de `registry.js`. Além dos testes especializados, as verificações complementares exercitam personalidade, saúde/bem-estar, estudos, ferramentas Dev, Termux/criação de apps, execução JavaScript em iframe isolado, voz pt-BR via contrato de `speechSynthesis` simulado (sem saída audível no CI), central de erros ADM, autorização e leitura de status da evolução, segurança, editor ADM sem credencial, conversão de texto, arquivos, autocorreção, revisão de português, fusão de estilo, práticas, histórico, sabedoria avançada, automação local, utilidades, Gerenciador de Diálogo, Auto-Reparo, Conversa (charada/debate), roteamento de redes sociais, busca GitHub com API simulada, TVmaze com resposta simulada e sanitização de resultados, e Openverse com sucesso e indisponibilidade simulados.
A matriz e o auditor classificam 42/42 departamentos com pelo menos um comportamento representativo testado; isso não equivale à cobertura integral de todas as funções. Permanecem lacunas de integração em `entretenimento`, `musica` e `buscador-midia-github`: TVmaze/Openverse/GitHub usam fixtures para validar contratos, parsing, sanitização e fallback, não a disponibilidade contínua dos provedores; a busca de vídeo em múltiplos sites ainda não tem validação end-to-end de todos os fornecedores. Auto-Reparo tem testes de pré-processamento, alternativas, saneamento e proteção de credenciais, mas não teve todo o ciclo de backup/rollback/monitoramento de 24 horas exercitado. Voz verifica encaminhamento pt-BR por API simulada, não reprodução audível em dispositivo físico. Saúde é cálculo educativo, e os testes automatizados não substituem revisão humana de qualidade. Portanto, “com comportamento representativo testado” não equivale a “aprovado integralmente em produção”.

O arquivo `auto_reparador.js` aparece no inventário, mas a busca de referências no snapshot não encontrou um consumidor ativo. Foi preservado; não foi excluído sem uma análise de dependência e impacto adicional.

## Critério de conclusão

A branch só poderá ser considerada pronta para integração após o workflow geral, o teste do site e a validação do núcleo generativo terminarem sem regressões. O benchmark conversacional é um gate separado. Esta auditoria não autoriza publicar o modelo de chat nem alterar os pesos do núcleo próprio.
