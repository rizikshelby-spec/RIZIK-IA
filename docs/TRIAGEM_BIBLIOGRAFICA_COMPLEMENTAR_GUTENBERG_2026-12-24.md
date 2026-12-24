# Triagem bibliográfica complementar — candidatos Gutenberg não baixados

**Data:** 24/12/2026  
**Escopo:** cinco descobertas adicionais registradas em `data/gutenberg_candidates/expansao-diversidade-hold-2026-12-23.json`.  
**Estado:** triagem bibliográfica somente. Nenhum texto foi baixado nesta etapa, nenhum SHA-256 foi calculado, nenhuma revisão humana foi realizada e nenhuma permissão foi concedida.

## Resultado por item

| ID | Obra / autoria | Evidência bibliográfica observada | Pendências e riscos |
|---|---|---|---|
| PG-30341 | *Contos Paraenses* — João Marques de Carvalho | A ficha identifica o autor (1866–1910), português, contos e poemetos em prosa. A transcrição identifica Pará, Pinto Barbosa & C., 1889. O Gutenberg atribui a produção a Pedro Saborano a partir de scans do Google Books. | Conferir exemplar/edição de 1889, dedicatória, eventuais acréscimos editoriais, proveniência do scan e elementos de terceiros. A ficha declara domínio público nos EUA, não no Brasil. |
| PG-28691 | *Contos do Norte* — João Marques de Carvalho | A ficha identifica o mesmo autor e lista oito narrativas. A produção também é creditada a Pedro Saborano a partir de scans do Google Books. | A ficha consultada não fixa a edição/publicação original. Há referências secundárias a edições em anos diferentes; resolver a divergência diretamente no front matter do exemplar antes de fixar edição e hash. Manter na mesma família de autoria de PG-30341 e PG-29161. |
| PG-29161 | *Entre as Nymphéas* — João Marques de Carvalho | O front matter identifica Buenos Aires, Arnoldo Moen, 1896; o prefácio é datado de 1895. O volume tem duas partes e doze peças listadas. A transcrição informa manutenção da grafia original e correção de erros tipográficos sem dúvida. Produção creditada a Pedro Saborano a partir de scans do Google Books. | Revisar capa/imagens, proveniência do exemplar, intervenção editorial declarada e citações de outros autores. Manter na mesma família de autoria dos outros dois títulos de João Marques de Carvalho. |
| PG-63606 | *Lupe* — Affonso Celso de Assis Figueiredo (1860–1938) | O front matter identifica uma segunda edição corrigida, com prefácio novo, Pernambuco, Hugo & C., 1895. O prefácio contém citações atribuídas a Racine e longas passagens atribuídas a Victor Hugo, inclusive com indicação de citação de memória. | Revisar separadamente o texto de Affonso Celso, o prefácio novo, as citações/traduções incorporadas, as imagens e a edição específica. Não presumir que a situação da obra principal resolve os direitos de todo material incorporado. |
| PG-34750 | *Mysterio do Natal* — Henrique Coelho Netto (1864–1934) | O front matter identifica Porto, Livraria Chardron / Lello & Irmão, 1911. A edição contém fotografia de Coelho Netto e logotipo editorial. O próprio front matter declara registro em bibliotecas nacionais de Lisboa e Rio de Janeiro e menciona o acordo Brasil–Portugal de 1889. | A declaração histórica de registro não é autorização atual para treinamento. Conferir a edição, fotografia, logotipo, eventuais materiais editoriais e a situação jurídica no Brasil. O Gutenberg informa domínio público nos EUA e instrui usuários fora dos EUA a verificar a lei local. |

## Controles de diversidade e duplicidade

- PG-30341, PG-28691 e PG-29161 são da mesma pessoa autora. Devem ser tratados como uma única família de autoria para qualquer split, nunca como três autores independentes.
- Os títulos e sumários catalográficos consultados não bastam para provar ausência de duplicação textual entre as três obras. A comparação de texto integral permanece pendente até que os arquivos exatos sejam obtidos e hash-pinned.
- PG-63606 e PG-34750 acrescentariam duas famílias de autoria distintas, mas não podem ser contados como dados utilizáveis antes das revisões independentes.
- Nenhum dos cinco itens deve ser incorporado ao corpus, dividido em train/validation/test, usado em embeddings/RAG ou incluído em treino/SFT nesta fase.

## Fontes de triagem

- [Project Gutenberg — PG-30341, Contos Paraenses](https://www.gutenberg.org/ebooks/30341)
- [Project Gutenberg — PG-28691, Contos do Norte](https://www.gutenberg.org/ebooks/28691)
- [Project Gutenberg — PG-29161, Entre as Nymphéas, texto e front matter](https://www.gutenberg.org/files/29161/29161-h/29161-h.htm)
- [Project Gutenberg — PG-63606, Lupe, texto e front matter](https://www.gutenberg.org/files/63606/63606-h/63606-h.htm)
- [Project Gutenberg — PG-34750, Mysterio do Natal, texto e front matter](https://www.gutenberg.org/cache/epub/34750/pg34750-images.html)

## Gate seguinte

Para cada candidato, obter o arquivo exato e registrar os hashes do original e do texto limpo; conferir edição, autoria, integridade, prefácios, notas, imagens, citações, traduções e terceiros; então solicitar/recolher as três revisões independentes distintas, com evidência e SHA-256 exato. Até lá, manter todas as permissões como `false`, sem importação, sem split e sem treinamento.
