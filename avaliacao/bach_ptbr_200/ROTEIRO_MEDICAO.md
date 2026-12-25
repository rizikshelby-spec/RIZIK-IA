# Roteiro de medição — BACH PT-BR (200 perguntas)

## Isolamento obrigatório
- O conjunto em `avaliacao/bach_ptbr_200/perguntas.jsonl` é exclusivamente de avaliação.
- Não usar as perguntas, respostas esperadas ou critérios em pré-treino, SFT, RAG, embeddings, prompts de treino ou ajuste de pesos.
- Não consultar, copiar ou adaptar os 31 casos congelados.
- Cada rodada registra commit/versão do modelo, data, parâmetros de geração e SHA-256 do JSONL.
- Enviar ao modelo apenas a pergunta, sem mostrar resposta esperada ou critério.

## Classificação por pergunta
Atribuir exatamente um estado:
- **acerto**: resposta factualmente correta e satisfaz todos os elementos essenciais do critério. Paráfrases válidas são aceitas.
- **erro**: resposta incorreta, contraditória, irrelevante ou omite requisito essencial.
- **vazia**: conteúdo vazio, só espaços, falha/timeout sem resposta ou marcador explícito de ausência.

Resposta parcialmente correta entra como **erro** no placar binário e recebe `partial=true`, com justificativa. Não arredondar parcial para acerto. A resposta esperada é referência curta; o critério de aceitação é a regra principal.

## Registro por item
Criar CSV UTF-8 com colunas `id,response,status,partial,reason,reviewer`. O ID e a categoria são obtidos do JSONL original e não devem ser reescritos. Exemplo:
```csv
id,status,partial,reason,reviewer
BACH-EVAL-saudacao-001,"Bom dia! Como vai?",acerto,false,"Saudação matinal cordial presente.",revisor-01
BACH-EVAL-estudo-001,"Revise tudo de uma vez.",erro,true,"Mencionou revisão, mas não propôs dividir o conteúdo.",revisor-01
BACH-EVAL-ciencia-001,,vazia,false,"Geração sem conteúdo.",revisor-01
```
O arquivo de respostas do modelo deve ser preservado separadamente, sem sobrescrever as perguntas.

## Resumo por categoria
Cada categoria contém 20 itens. Informar:
- contagem de acertos, erros, vazias e parciais;
- taxa de acerto total = acertos / 20;
- taxa de resposta válida = (acertos + erros) / 20;
- taxa de acerto entre válidas = acertos / (acertos + erros), quando houver respostas válidas.

## Resumo geral
Somar as dez categorias e confirmar `acertos + erros + vazias = 200`. Informar acerto sobre o total (acertos/200) e entre respostas válidas. Mostrar vazias separadamente; nunca ocultar timeout ou resposta ausente. Apresentar exemplos de acertos e falhas sem alterar o conjunto de avaliação.

## Revisão e interpretação
Recomenda-se segunda avaliação humana cega para casos ambíguos, com divergências registradas. Resultados medem a versão testada; não autorizam automaticamente treinamento nem mudança de pesos.
