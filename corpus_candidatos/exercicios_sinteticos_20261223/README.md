# Exercícios sintéticos BACH — pacote de revisão

- Registros: 32 exercícios originais em oito categorias.
- Formato: JSONL com mensagens e metadados de proveniência.
- Estado: rascunho sintético; revisão humana pendente.
- Verificação de separação: 34 mensagens de usuário do pacote foram comparadas somente para detectar colisões com os 31 prompts congelados; resultado: 0 correspondências exatas e 0 pares com Jaccard lexical ≥ 0,80. Essa verificação não demonstra independência semântica completa.
- Treinamento: **bloqueado** (training_permission=false).
- Avaliação/holdout oficial: **bloqueado** (evaluation_permission=false).
- RAG e benchmark dos 31 casos: **não utilizar**.

## Conteúdo

O lote cobre português, compreensão, matemática, programação, continuidade, seguimento de instruções, conhecimento e honestidade/gestão de incerteza. Os exercícios são material novo de desenvolvimento e não foram copiados do benchmark congelado de 31 casos.

## Limite de independência

Todos os exemplos foram produzidos no mesmo lote sintético e compartilham a mesma família de origem/autoria. O separador por famílias deve mantê-los juntos; não se deve inventar independência por registro nem dividir artificialmente esse conjunto em treino e validação. Para SFT futuro, será necessário ampliar a base com conversas humanas autorizadas de origens e autorias distintas, revisar e editar cada item e atualizar o manifesto com permissão comprovada.

## Revisão necessária

A revisão humana deve verificar cada resposta, corrigir erros, adicionar exemplos de formulações alternativas, anotar dificuldade e confirmar se o conteúdo pode ser reutilizado. Só depois disso o manifesto poderá ser alterado por uma pessoa autorizada, com evidência documental. A existência deste pacote não satisfaz o preflight SFT.
