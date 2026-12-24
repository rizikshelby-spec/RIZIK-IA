# Nota preliminar de prazo autoral brasileiro para triagem de obras BACH

**Data:** 24/12/2026  
**Estado:** subsídio documental para revisão humana; não é parecer jurídico, aprovação de fonte nem autorização de treinamento.

## Regra usada somente para triagem

O art. 41 da Lei nº 9.610/1998 estabelece que os direitos patrimoniais do autor duram 70 anos, contados de 1º de janeiro do ano seguinte ao falecimento. Para organizar a fila, a coluna “ano projetado de entrada em domínio público” aplica aritmeticamente essa regra: ano do falecimento + 71.

Essa conta **não decide** o status jurídico de um arquivo específico. A revisão precisa considerar a legislação aplicável no tempo, coautoria (art. 42), obra póstuma, autoria/atribuição, direitos de tradutor/adaptador, editor, prefaciador, ilustrador, fotógrafo, titulares de imagens, citações, notas e outros materiais incorporados. O art. 14 também diferencia a obra original em domínio público de adaptações e traduções protegidas. Os direitos morais e a atribuição do autor continuam relevantes mesmo quando os direitos patrimoniais expiraram.

Fontes normativas e explicativas:
- Lei nº 9.610/1998, texto oficial do Planalto, arts. 14 e 41–45: https://www.planalto.gov.br/ccivil_03/leis/l9610.htm
- Texto atualizado da Lei nº 9.610/1998 na Câmara dos Deputados: https://www2.camara.leg.br/legin/fed/lei/1998/lei-9610-19-fevereiro-1998-365399-normaatualizada-pl.html
- Senado Federal, Guia de Direitos Autorais (prazo patrimonial, contagem e direitos morais): https://www12.senado.leg.br/manualdecomunicacao/guia-de-direitos-autorais

## Autores da fila com data de falecimento corroborada

| Autor | Falecimento indicado por fonte institucional | Ano projetado de entrada em domínio público pela fórmula do art. 41 | Fonte de conferência |
|---|---:|---:|---|
| Aluísio Azevedo | 21/01/1913 | 1984 | Academia Brasileira de Letras e Biblioteca Nacional |
| Raul Pompéia | 25/12/1895 | 1966 | Academia Brasileira de Letras e Biblioteca Nacional |
| Júlia Lopes de Almeida | 30/05/1934 | 2005 | Biblioteca Nacional |
| Visconde de Taunay | 25/01/1899 | 1970 | Academia Brasileira de Letras |
| Bernardo Guimarães | 10/03/1884 | 1955 | Academia Brasileira de Letras e Biblioteca Nacional |
| José de Alencar | 12/12/1877 | 1948 | Academia Brasileira de Letras e Biblioteca Nacional |
| Gonçalves Dias | 03/11/1864 | 1935 | Academia Brasileira de Letras |
| Affonso Celso | 11/07/1938 | 2009 | Academia Brasileira de Letras e Biblioteca Nacional |
| Coelho Neto | 28/11/1934 | 2005 | Academia Brasileira de Letras |
| Machado de Assis | 29/09/1908 | 1979 | Academia Brasileira de Letras e Biblioteca Nacional |
| Lima Barreto | 01/11/1922 | 1993 | Biblioteca Nacional |

Páginas institucionais consultadas:
- Aluísio Azevedo: https://www.academia.org.br/node/28/biografia ; https://bndigital.bn.gov.br/aluisio-azevedo/
- Raul Pompéia: https://www2.academia.org.br/academicos/raul-pompeia/biografia ; https://bndigital.bn.gov.br/raul-pompeia-2/
- Júlia Lopes de Almeida: https://bndigital.bn.gov.br/dossies/periodicos-literatura/personagens-periodicos-literatura/julia-lopes-de-almeida/
- Visconde de Taunay: https://www.academia.org.br/academicos/visconde-de-taunay/biografia
- Bernardo Guimarães: https://www.academia.org.br/academicos/bernardo-guimaraes/biografia ; https://bndigital.bn.gov.br/bernardo-guimaraes/
- José de Alencar: https://www2.academia.org.br/academicos/jose-de-alencar/biografia ; https://bndigital.bn.gov.br/jose-de-alencar/
- Gonçalves Dias: https://www.academia.org.br/academicos/goncalves-dias/biografia
- Affonso Celso: https://www.academia.org.br/academicos/afonso-celso/biografia ; https://bndigital.bn.gov.br/dossies/periodicos-literatura/personagens-periodicos-literatura/affonso-celso/
- Coelho Neto: https://www2.academia.org.br/academicos/coelho-neto/biografia
- Machado de Assis: https://www.academia.org.br/academicos/machado-de-assis/biografia ; https://bndigital.bn.gov.br/machado-de-assis-2/
- Lima Barreto: https://bndigital.bn.gov.br/lima-barreto/

## Aplicação à fila de revisão

A lista acima dá suporte documental para priorizar as famílias de autores já presentes no lote de 14 obras em quarentena e para os cinco achados bibliográficos ainda sem hash. Ela não promove nenhum item. Em particular:

- Os dois volumes de *O Guarany* permanecem em HOLD até que a reserva de direitos da edição específica seja resolvida.
- *Obras poeticas de Gregorio de Mattos Guerra* permanece em HOLD por atribuição e conteúdo editorial; esta nota não inclui uma data de falecimento independente para Gregório de Matos.
- Os itens de João Marques de Carvalho permanecem sem promoção até confirmar a data biográfica em fonte institucional, a edição exata e os hashes dos arquivos.
- *Lupe* continua exigindo revisão do novo prefácio e das citações de terceiros.
- Qualquer coautoria, obra póstuma, prefácio, edição crítica, tradução, ilustração ou outro componente de terceiro deve ser analisado separadamente.

## Estado operacional obrigatório

- Todos os 14 itens atualmente na fila continuam com `training_permission=false`, `commercial_use_allowed=false`, `checkpoint_distribution_permission=false` e `independent_reviews_complete=false`.
- Os cinco achados adicionais continuam sem download, sem SHA-256 fixado e sem importação.
- Não alterar partições, corpus ativo, tokenizer ou checkpoints com base nesta nota.
- Cada texto exato só poderá ser considerado depois de três revisões independentes vinculadas ao SHA-256 do arquivo efetivamente revisado: conteúdo/privacidade, direitos/edição no Brasil e escopo comercial/checkpoint.
- Depois das revisões, recalcular a diversidade por família autoral e os tokens Byte-BPE v2; manter autores inteiros fora de partições cruzadas.
- Nenhuma conclusão desta nota elimina a necessidade de revisar a edição fornecida pelo Project Gutenberg nem autoriza uso comercial ou distribuição de pesos.

**Conclusão:** a nota reduz o trabalho de pesquisa biográfica preliminar e aponta anos que merecem conferência jurídica por obra. O gate de direitos continua fechado.
