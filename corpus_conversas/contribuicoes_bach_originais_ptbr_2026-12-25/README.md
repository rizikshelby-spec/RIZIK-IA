# Diálogos originais PT-BR para a BACH

## Conteúdo
Conjunto de 500 pares originais de pergunta e resposta em português brasileiro, criados por IA a pedido do proprietário e especificamente para o projeto BACH. Dez categorias equilibradas, com saudacao: 50, apresentacao: 50, sentimentos: 50, estudo: 50, matematica: 50, receita: 50, brasil: 50, ciencia: 50, dia_a_dia: 50, capacidades_bach: 50.

Formato JSONL: um objeto por linha, com pergunta, resposta, origem, categoria, famílias de proveniência e identificador único.

## Origem e declaração do proprietário
A origem é geração original por IA nesta contribuição, solicitada pelo proprietário do projeto para a BACH. O manifesto registra essa intenção e o escopo de uso pretendido no projeto. Isso não equivale a uma licença aberta, cessão de direitos ou autorização comercial legalmente validada. Não se atribui autoria humana nem se inventa parecer independente.

O identificador de licença no manifesto é um estado de registro pendente, não uma licença pública. Nenhuma aprovação independente é alegada.

## Quarentena
**QUARENTENA OBRIGATÓRIA.** Permanecem falsos os indicadores de permissão de treinamento, uso comercial e distribuição de checkpoints. Não usar em pré-treino, SFT, embeddings, RAG ou checkpoints até existir uma decisão de licença válida, registrada e revisada. Não há integração automática ao treinamento.

## Avaliação congelada
Os 31 casos congelados de avaliação não foram consultados, copiados nem usados como exemplos.

## Testes
`python -m unittest scripts/testar_dialogos_originais_bach.py -v`
