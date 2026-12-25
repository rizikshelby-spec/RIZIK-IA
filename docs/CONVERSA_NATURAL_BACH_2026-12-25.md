# Conversa natural da BACH — auditoria e implementação (2026-12-25)

## Escopo e isolamento

Esta frente parte da `main` no commit `7ce4bb02e61e49cdef4198da39e64de28f16fc70`.
Não altera `bach-caminho-solo`, não altera o PR 337 e não modifica arquivos da branch do PR 346.
A avaliação de 200 perguntas do PR 346 é somente instrumento de medição:
- branch de origem: `bach-avaliacao-200-multiturno-300-2026-12-25`;
- arquivo: `avaliacao/bach_ptbr_200/perguntas.jsonl`;
- SHA-256 esperado: `379889f4aaecd41c2e816517e9e8b779307a275d2a0bb1899d40162b035035db`;
- não usar em treino, SFT, RAG ou embeddings;
- não acessar, copiar ou adaptar os 31 casos congelados.

## Mapa da auditoria

| Local | Comportamento encontrado | Tratamento nesta frente |
|---|---|---|
| `index.html` — roteador principal | Saudações e respostas de contexto podiam ser interceptadas antes da geração própria. | Conversa natural passa a ser o caminho padrão quando o plano seleciona a rota `conversation`. |
| `index.html` — após tentativa do modelo | Se a geração falhasse, o fluxo podia continuar para módulos antigos e respostas determinísticas de conversa. | Retorno transparente de falha; não substitui o modelo por resposta pronta. |
| `index.html` — `ResolvedorContexto`, `Conversa`, `RizikBrain`, `Fatos` e `Mente` | Rotas antigas contêm respostas fixas e heurísticas. | São preservadas para compatibilidade, mas ficam fora do caminho padrão da rota conversacional. |
| `brain.js` | Identidade, saudações, capacidades, memória e estados sociais têm respostas determinísticas. | Não é usado como fallback na rota conversacional natural. Continua disponível para memória/funções legadas fora dessa rota. |
| `conversa.js` | Vários padrões de conversa retornam textos fixos. | Não é usado como fallback na rota conversacional natural. |
| `bach_capacidades.js` | Data, regra, plano, memória e código dependiam de padrões de linguagem muito específicos; `/capacidades` era tratado como pedido de status. | Ampliadas formulações naturais; `/capacidades` e a palavra isolada `capacidades` deixam de ser interface de conversa. `status()` continua disponível como diagnóstico interno. |

## Política de conversa

- O modo natural fica ativo por padrão.
- A preferência de QA pode desativá-lo localmente com `localStorage.setItem("bach_natural_chat_v1", "disabled")`; reativação: remover essa chave. O objeto `window.BACHChatMode` expõe os mesmos controles para testes locais.
- A rota conversacional tenta o cérebro próprio. O modo experimental continua separado e não é ativado silenciosamente.
- Se não houver modelo aprovado carregado nem modo experimental explicitamente habilitado, a BACH informa a falha de geração em vez de improvisar uma resposta antiga.
- Ferramentas determinísticas continuam antes da geração conversacional quando produzem um resultado verificável: cálculo, data, regra, plano, memória e análise estática de código.
- A saída da ferramenta é resultado de operação real, não substituto de uma geração neural que falhou.

## Testes acrescentados

`scripts/testar_bach_capacidades.mjs` cobre:
- `/capacidades` não é mais tratado como fala;
- data em linguagem natural e número por extenso;
- identificação de padrão sem frase de comando;
- planejamento com formulação conversacional;
- gravação de memória com formulação natural;
- análise de código com pedido coloquial;
- mensagens comuns não são interceptadas pelo roteador de ferramentas.

O workflow dedicado executa o teste de capacidades e a validação estrutural do JavaScript/site.

## Medição de 200 perguntas — execução pareada

O workflow `.github/workflows/medir-conversa-natural-bach.yml` recupera temporariamente, sem copiar para o branch, o JSONL do PR 346, confere seu SHA-256 e executa as 200 perguntas na versão-base `main` e na versão desta branch, no mesmo Chromium e com o modo experimental desativado (comportamento padrão do site). Preserva as respostas literais em `antes.jsonl` e `depois.jsonl`, além do resumo.

A mensagem explícita de indisponibilidade do modelo é contada como vazia. Respostas não vazias ficam pendentes de revisão criterial; não são automaticamente declaradas acertos por coincidência lexical. O resumo informa separadamente vazias e pendentes, sem inventar acertos/erros. A classificação final precisa seguir os critérios de aceitação do PR 346.

O repositório registra que `artifacts/bach-chat/status.json` está com `published=false`; o núcleo base está marcado como experimental e não aprovado para conversa de produção. Por isso, esta medição compara o comportamento padrão real do site e não ativa silenciosamente o checkpoint experimental. O conjunto não é treinado nem alterado; os 31 casos congelados não são consultados.

## Limites desta entrega

Esta frente altera o roteamento e a política de fallback, não treina pesos nem declara o Transformer conversacional aprovado. A aprovação final depende dos testes do site/chat e da medição pareada de 200 perguntas.
