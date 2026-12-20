# Política de decisão e qualidade de respostas — BACH AI

**Status:** implementação experimental na branch de integração do PR #63. Ainda não está na branch `main` nem publicada em produção.

## Fonte única de decisão

A BACH já possui um plano operacional central em `AgenteCognitivo.plan()`. Esse plano classifica a intenção, seleciona rota, formato, pesquisa, capacidades e verificações.

A função `buildDecisionPolicyBlock()` **não classifica novamente a mensagem**. Ela apenas converte o `cognitivePlan` existente em orientações de resposta para o cérebro próprio. Isso evita dois classificadores independentes e mantém a arquitetura com uma única fonte de decisão.

A política é aplicada tanto ao prompt normal quanto ao prompt compacto usado para entradas longas. O caminho compacto recebe o mesmo plano e as mesmas regras, em vez de perder as instruções operacionais quando a mensagem ultrapassa o limite de tamanho.

## Princípios adotados

1. **Planejamento proporcional:** perguntas simples recebem respostas diretas; solicitações compostas devem cobrir todas as tarefas identificadas, na ordem.
2. **Pesquisa com evidência:** usar apenas trechos efetivamente lidos, citar identificadores fornecidos e reconhecer quando nenhuma evidência foi anexada. Nunca simular navegação.
3. **Programação confiável:** preservar stack e arquitetura existentes, propor a menor mudança adequada e não declarar execução de código ou testes sem resultado confirmado.
4. **Cálculos verificáveis:** conferir operação, premissas, unidades e arredondamento.
5. **Mídia com limites claros:** não inventar transcrição, objetos ou detalhes visuais/sonoros ausentes.
6. **Ações verdadeiras:** diferenciar instruções de ações executadas; exigir confirmação da ferramenta e respeitar autorização para ações irreversíveis.
7. **Continuidade:** usar contexto e memória apenas para resolver referências identificadas pelo plano; não completar lacunas com fatos inventados.
8. **Resposta natural:** evitar etapas desnecessárias em conversas simples e adaptar a forma de resposta ao objetivo.

## Integração técnica

- `AgenteCognitivo.plan()` permanece como o único classificador/planejador.
- `buildDecisionPolicyBlock(cognitivePlan, options)` transforma a rota e as restrições existentes em regras de resposta.
- `buildPrompt()` incorpora a política ao prompt normal e ao compacto.
- A política considera a rota, a intenção, o formato, a complexidade, as facetas, a referência contextual, as evidências fornecidas e as exigências de verificação/confirmação.
- Não cria um segundo RAG, memória, planejador ou modelo.
- Não adiciona Gemini, APIs pagas ou dependências Vercel.
- Não altera pesos, checkpoints, tokenizer, manifesto ou corpus.

## Validação

O teste `scripts/testar_politica_decisao.mjs` cobre:
- respostas diretas;
- pesquisa sem evidências e com passagens fornecidas;
- programação e proteção contra alegações falsas de execução;
- cálculos e verificação;
- limites de mídia;
- diagnóstico e ações externas;
- continuidade e pedidos compostos;
- preservação da política no prompt compacto para entradas longas;
- ausência de um segundo classificador de intenção.

O workflow `validar-bach.yml` executa o teste junto à suíte existente.

## Limitações e aprovação

Checks verdes confirmam execução dos testes automatizados, não uma melhora conversacional comprovada. Antes de integrar em `main`, ainda é necessária revisão humana e avaliação independente de naturalidade, precisão, coerência, cobertura, latência e regressões. Nenhum modelo conversacional é promovido por esta alteração.
