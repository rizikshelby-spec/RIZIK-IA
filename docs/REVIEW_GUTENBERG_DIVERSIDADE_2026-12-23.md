# BACH — revisão de direitos e diversidade dos candidatos Gutenberg (23/12/2026)

## Estado

A lista de 14 obras é uma **fila de revisão em quarentena**, não um corpus aprovado. O manifesto original do artefato mantém todas as permissões como false. Esta PR acrescenta somente metadados de fontes biográficas, projeção de splits e um validador fail-closed. Nenhum texto é copiado para o corpus ativo.

## Por que ampliar

A auditoria real do corpus combinado encontrou 1.676.586 tokens BPE no treino para 2.215.296 parâmetros (0,757 token/parâmetro), 88,26% de concentração em Machado de Assis e apenas duas autorias literárias no treino. O gate falhou em escala, diversidade e holdouts de autores.

A fila inclui 14 itens e autorias distintas de Aluísio Azevedo, Raul Pompéia, Júlia Lopes de Almeida, Visconde de Taunay, Bernardo Guimarães, José de Alencar, Gonçalves Dias e Gregório de Matos. As fontes biográficas brasileiras foram registradas por obra/autor no manifesto.

## Splits propostos, nunca automáticos

- **Treino, após aprovação:** O Atheneu, A Falência, Innocencia, A Escrava Isaura, Cantos, A Intrusa, Ao Entardecer e Historias Brazileiras.
- **Validation, como autoria inédita no treino:** A Pata da Gazella, de José de Alencar.
- **Test, como autoria inédita no treino:** O Cortiço, de Aluísio Azevedo.
- **HOLD:** o volume de Gregório de Matos, Ubirajara e os dois volumes de O Guarany.

A proposta adicionaria condicionalmente 2.777.465 caracteres limpos de treino, levaria o conjunto a sete autores literários de treino e reduziria a participação estimada de Machado de Assis a 48,56%. Esse cálculo é por caracteres, não por tokens BPE. Dois títulos de Taunay ainda não têm a edição original identificada na ficha do Gutenberg; por isso a proposta de treino é condicional a essa confirmação. A medição BPE deverá ser refeita sobre os textos efetivamente aprovados.

## Pontos que bloqueiam a aprovação

1. O Project Gutenberg explica que seu status de domínio público é determinado pela lei dos EUA; usuários de outros países devem verificar a lei local. O próprio projeto informa que as transcrições podem combinar fontes, ter modernização ortográfica e conter front matter de terceiros.
2. A Lei 9.610/1998, art. 41, permite fazer uma triagem do prazo patrimonial da obra original pelo falecimento do autor. Isso não libera automaticamente edições, prefácios, notas, adaptações, traduções, compilações, ilustrações, fotografias, legendas ou contribuições de terceiros.
3. *Innocencia* identifica Alfredo Norfini como ilustrador; imagens, legendas e outros elementos gráficos ficam fora até revisão específica.
4. *O Guarany* declara reserva de direitos na edição-fonte. Os dois volumes permanecem em HOLD e não podem ser separados.
5. A edição de *Ubirajara* e as edições originais de *Ao Entardecer* e *Historias Brazileiras* precisam de confirmação no exemplar-fonte.
6. O volume de Gregório de Matos inclui biografia atribuída a Manuel Pereira Rebello; autoria, data e direitos dessa contribuição precisam ser separados da obra poética.
7. Todos os textos precisam passar por inspeção de OCR, front matter, citações, duplicatas exatas e quase duplicatas.
8. Aprovação humana independente, por título, deve registrar revisor, data, decisão e justificativa.

## Saída da quarentena

Após revisão humana individual: gerar novo manifesto aprovado, preservar hashes de origem e texto limpo, importar apenas itens autorizados, reconstruir splits por obra/autoria, reexecutar auditoria de diversidade e medição BPE. O SFT continua bloqueado até a base linguística e o conjunto de diálogos humanos autorizados passarem nos gates.

## Fontes normativas e bibliográficas

- Lei 9.610/1998, arts. 7º, 14º, 29º e 41º: https://www.planalto.gov.br/ccivil_03/leis/l9610.htm
- Project Gutenberg, Permissions, Licensing and other Common Requests: https://www.gutenberg.org/policy/permission.html
- ABL / BNDigital: URLs de biografia por autor estão registradas em `data/gutenberg_candidates/review-2026-12-23.json`.
