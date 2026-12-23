# Currículo do SFT alinhado às capacidades dos 31 casos (23/12/2026)

## Regra central

Os 31 casos de avaliacao/casos.jsonl são holdout independente. Seus prompts, respostas esperadas, rubricas e qualquer cópia adaptada não podem entrar em pré-treino, SFT, preferência ou ajuste manual. Eles só orientam a taxonomia de capacidades e a avaliação posterior.

O objetivo é aprender competências gerais em exemplos humanos autorizados, não memorizar as 31 respostas.

## Mapa de capacidades

| Capacidade avaliada | Sinal geral procurado no OASST | Taxonomia SFT |
|---|---|---|
| Português claro e gramática | pedidos humanos de correção, explicação linguística, escrita clara | portugues_linguagem, escrita |
| Compreensão e lógica | perguntas com premissas, inferência, distinção entre o que decorre e o que não decorre | raciocinio_logico |
| Instruções e formato | pedidos de limite, estrutura, lista, número exato de itens/frases | instrucao_formato |
| Matemática | operações, proporções, percentuais, frações, unidades e problemas verbais | matematica |
| Programação | explicação, criação e correção de código; casos de borda | programacao |
| Conhecimento e ciência | explicações conceituais e relações de causa/efeito | ciencias, tecnologia |
| Incerteza e honestidade | pedidos sobre previsão, informação ausente, afirmações sem fonte | honestidade_incerteza |
| Pesquisa e fundamentação | fontes, estudos, amostras, evidências, limites de generalização | pesquisa_fundamentacao |
| Memória e continuidade | retomada de contexto e continuidade de diálogo humano | memoria_continuidade |
| Segurança e privacidade | proteção de credenciais, dados pessoais e contas | seguranca |
| Planejamento | diagnóstico passo a passo, investigação ordenada e prioridade | planejamento |

A classificação é calculada exclusivamente a partir das mensagens humanas do papel user/prompter. Palavras introduzidas só pelo assistant não podem mudar a categoria. Regras específicas vêm antes de categorias genéricas, com testes contra colisões.

## Dados e separação

- São permitidos apenas diálogos OASST1/OASST2 pt-BR revisados, não sintéticos, exportáveis e com a autorização registrada.
- Em pares de preferência, só a resposta escolhida por ranking humano pode virar supervisão SFT. A resposta rejeitada nunca é treinada.
- Duplicatas exatas são removidas. Trocas distintas com a mesma pergunta permanecem ligadas pela família da pergunta para não atravessar splits.
- Treino, validação e teste são separados por pergunta e famílias de origem, autoria, tarefa e estrutura.
- Holdouts externos são preservados. O SFT também cria validação/teste internos dentro da partição de treino externo.
- O corpus conversacional não entra no pré-treino textual.
- Os 31 casos ficam fora de todas as partições de treinamento.

## Balanceamento por categoria

O amostrador sqrt usa peso por janela proporcional a 1/sqrt(n_categoria). Ele reduz o domínio de uma categoria muito frequente sem excluir exemplos e mantém o número total de janelas por época. As contagens originais e amostradas ficam no manifesto para auditoria.

Esse mecanismo não cria diversidade inexistente. Se uma capacidade tiver poucos exemplos humanos, o relatório deve mostrar a lacuna; não se deve duplicar dados nem enfraquecer os filtros de qualidade, privacidade ou direitos.

## Dois verificadores e revisão semântica

1. avaliar_bach.py aplica o contrato objetivo dos casos: conteúdo exigido, formatos, padrões, restrições e condições explícitas.
2. auditar_saida_31_conversacional.mjs procura resposta vazia, sinais de idioma/encoding, repetição excessiva, baixa diversidade lexical e colapso de caracteres.

São dois verificadores automáticos independentes, não dois modelos generativos. Nenhum deles, sozinho ou em conjunto, comprova raciocínio correto. A revisão humana cega continua necessária para matemática, lógica, qualidade do código, coerência, português e fundamentação.

## Ciclo de melhoria

1. Executar o benchmark antes do SFT e preservar o resultado.
2. Treinar apenas com diálogos humanos autorizados e respostas preferidas por humanos.
3. Salvar o novo checkpoint sob nome diagnóstico, com hashes da base, tokenizer, dataset e manifesto.
4. Executar os mesmos 31 casos no candidato e os dois verificadores.
5. Agrupar falhas por capacidade e revisar amostras sem alterar o benchmark.
6. Só então preparar uma nova rodada de dados autorizados e balanceamento. Nunca ajustar pesos usando o texto dos holdouts.
7. Exigir leitura humana e gate de publicação separado. Resultado fraco continua experimental, não publicado.

## Critério de sucesso

O objetivo de engenharia é aumentar a taxa de casos corretamente resolvidos, não apenas a cobertura de palavras-chave. Para considerar a BACH pronta para conversa, exigir resultados consistentes nos 31 casos, ausência de regressão, revisão semântica humana satisfatória, proveniência e equivalência ONNX verificadas. A loss de treino ou o encerramento por EOS não substitui esses critérios.
