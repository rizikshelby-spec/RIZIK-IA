# BACH — evidências bibliográficas e integridade das obras candidatas
**Data da revisão:** 2026-12-23  
**Lote:** `BACH-GUTENBERG-DIVERSITY-REVIEW-2026-12-23`  
**Estado:** revisão bibliográfica parcial; **todas as obras continuam em quarentena**.

Este registro acrescenta evidências bibliográficas e achados técnicos. Não é parecer jurídico e não substitui as revisões independentes de direitos, conteúdo e uso comercial. Nenhuma permissão foi concedida por este documento.

## Resultado do pacote e integridade

- Artefato de origem: `bach-gutenberg-ptbr-review-candidates`, ID `17480671278`, run `50898524396`.
- SHA-256 de `fontes.json`: `7b4dc6a9cb078ac17d87eb3e82c262188508060245e4b227e7dc7aaff69f0f41`.
- Os 14 textos processados tiveram seus SHA-256 conferidos contra o manifesto: 14/14 coincidiram.
- O importador rejeitou 5 itens adicionais: `Era uma vez...` (69239), `No Paiz dos Yankees` (24190), `Contos do Norte` (28691), `Entre as Nymphéas` (29161) e `Lupe` (63606). Permanecem excluídos.
- Na amostra dos 14 textos processados, a comparação encontrou zero arquivos integralmente idênticos após normalização e zero parágrafos normalizados repetidos acima de 180 caracteres. Isso não substitui detector semântico ou auditoria fuzzy completa.
- `Ubirajara` (38496) tem corrupção de codificação severa no texto extraído (mais de 4 mil padrões de mojibake observados) e resíduo do wrapper PGDP. Uma conversão exploratória recuperou sinais de acentuação, mas **não foi aplicada ao arquivo original**. O item permanece bloqueado.
- O registro de marcadores de figura indica conteúdo ilustrativo em alguns livros. O texto deve passar por inspeção de legendas, front matter e outros materiais de terceiros antes de qualquer extração definitiva.

## Verificação bibliográfica item a item

| eBook | Obra / autor | Edição ou publicação identificada | Resultado da revisão |
|---|---|---|---|
| 68541 | *O Atheneu* — Raul Pompéia | Livraria Francisco Alves, Brasil, 1888; a página Gutenberg identifica a obra como ilustrada pelo próprio autor. | Dados editoriais confirmados. Ainda falta inspeção do exemplar, do front matter e das imagens da Brasiliana; candidato a treino, não aprovado. |
| 69229 | *A Fallencia* — Júlia Lopes de Almeida | Officinas de Obras d'A Tribuna, Rio, 1901; página do fac-símile indica 2ª edição. | Edição confirmada. Imagens digitalizadas pelo Internet Archive não são incorporadas; revisar paratextos. Candidato a treino, não aprovado. |
| 68635 | *Innocencia* — Visconde de Taunay | N. Falcone & Cia., 1906; o exemplar indica “Décimo Primeiro Milheiro”; Alfredo Norfini aparece como ilustrador. | Edição e contribuição de ilustrador identificadas. Ilustrações/legendas ficam fora; revisar texto e front matter. Candidato a treino, não aprovado. |
| 74475 | *A Escrava Isaura* — Bernardo Guimarães | B. L. Garnier, Rio de Janeiro, 1875. | Dados editoriais confirmados. Imagens creditadas à Brasiliana Digital ficam fora; revisar elementos adicionais. Candidato a treino, não aprovado. |
| 74854 | *Cantos* — Antônio Gonçalves Dias | F. A. Brockhaus, Leipzig, 1860; 3ª edição. | Edição confirmada. Há prólogo e material citado/associado a Alexandre Herculano; revisar separadamente citações, retrato e demais paratextos. Candidato a treino, não aprovado. |
| 67594 | *A Intrusa* — Júlia Lopes de Almeida | Francisco Alves, Brasil, 1908. | Dados editoriais confirmados. Imagens creditadas ao HathiTrust ficam fora; revisar paratextos. Candidato a treino, não aprovado. |
| 62896 | *Ao Entardecer (Contos Varios)* — Visconde de Taunay | H. Garnier, Rio de Janeiro/Paris, 1901; folha de rosto do fac-símile confirma editor e ano. | A edição anteriormente pendente está bibliograficamente identificada. Ainda falta inspeção integral de edição, front matter e direitos de terceiros. Candidato a treino condicional, não aprovado. |
| 62525 | *Historias Brazileiras* — Sylvio Dinarte | B. L. Garnier, Rio de Janeiro, 1874. Brasiliana USP cataloga Visconde de Taunay como autor e registra Sylvio Dinarte como pseudônimo. | Autoria/pseudônimo e dados editoriais corroborados por Brasiliana USP e exemplar digital. Há epígrafes de Victor Hugo e Chamfort; revisar excertos e paratextos. Candidato a treino, não aprovado. |
| 67831 | *A Pata da Gazella* — José de Alencar | B. L. Garnier, Brasil, 1870. | Dados bibliográficos confirmados. Proposta de validation por autoria inédita; holdout continua congelado e fora de treino. |
| 69187 | *O Cortiço* — Aluísio Azevedo | H. Garnier, Brasil, 1897. | Dados bibliográficos confirmados. Proposta de test por autoria inédita; holdout continua congelado e fora de treino. |
| 71724 | *Obras poeticas de Gregorio de Mattos Guerra — Tomo I* — Gregório de Matos | Typographia Nacional, Rio de Janeiro, 1882; o título explicita “vida do poeta” por Manuel Pereira Rebello. | **HOLD.** A autoria e os direitos da biografia/contribuições adicionais precisam ser separados; fontes consultadas também divergem sobre o ano da morte do poeta. |
| 38496 | *Ubirajara* — José de Alencar | Folha de rosto indica Francisco Alves/Aillaud e Tipografia José Bastos, edição/impressão de 1911. | **HOLD.** A edição está identificada, mas o texto do pacote apresenta mojibake severo e wrapper de produção ainda presente. Requer nova transcrição/QA e novo hash. |
| 67724 | *O Guarany*, tomo primeiro — José de Alencar | 5ª edição, B. L. Garnier, 1883. | **HOLD.** A própria folha de rosto traz “Ficão reservados os direitos de propriedade.” Não incluir. |
| 67725 | *O Guarany*, tomo segundo — José de Alencar | 5ª edição, B. L. Garnier, 1883. | **HOLD.** A folha de rosto também traz reserva expressa de direitos. Manter os dois tomos juntos e excluídos. |

## Triagem legal — limite da evidência

O art. 41 da Lei 9.610/1998 estabelece o prazo patrimonial geral de setenta anos contado de 1º de janeiro do ano seguinte ao falecimento. Isso é apenas uma triagem da obra original: não libera automaticamente tradução, edição com contribuição criativa, notas, prefácio, ilustrações, fotografias, legendas, compilações ou textos de terceiros. A própria documentação do Project Gutenberg avisa que usuários fora dos Estados Unidos devem verificar a legislação local e que não há garantia sobre o estado dos direitos fora dos EUA.

Assim, datas de falecimento e datas de publicação confirmadas não bastam para marcar `training_permission`, `commercial_use_allowed`, `legal_reviewed` ou `checkpoint_distribution_permission` como verdadeiros. Essas quatro permissões continuam **false** para todas as 14 obras.

## Fontes verificadas

- Lei 9.610/1998, art. 41: https://www.planalto.gov.br/ccivil_03/leis/l9610.htm
- Termos do Project Gutenberg (verificação de direitos fora dos EUA): https://www.gutenberg.org/policy/terms_of_use
- *O Atheneu*, eBook 68541: https://www.gutenberg.org/ebooks/68541
- *A Fallencia*, eBook 69229 e fac-símile: https://www.gutenberg.org/ebooks/69229 ; https://www.gutenberg.org/cache/epub/69229/pg69229-images.html
- *Innocencia*, eBook 68635: https://www.gutenberg.org/ebooks/68635
- *A Escrava Isaura*, eBook 74475: https://www.gutenberg.org/ebooks/74475
- *Cantos*, eBook 74854: https://www.gutenberg.org/ebooks/74854
- *A Intrusa*, eBook 67594: https://www.gutenberg.org/ebooks/67594
- *Ao Entardecer*, eBook 62896 e fac-símile: https://www.gutenberg.org/ebooks/62896 ; https://www.gutenberg.org/files/62896/62896-h/62896-h.htm
- *Historias Brazileiras*, eBook 62525; Brasiliana USP confirma Taunay/Sylvio Dinarte e 1874: https://www.gutenberg.org/ebooks/62525 ; https://brasiliana.usp.br/handle/bbm/4864
- *A Pata da Gazella*, eBook 67831: https://www.gutenberg.org/ebooks/67831
- *O Cortiço*, eBook 69187: https://www.gutenberg.org/ebooks/69187
- *Obras poeticas de Gregorio de Mattos*, eBook 71724: https://www.gutenberg.org/ebooks/71724
- *Ubirajara*, eBook 38496: https://www.gutenberg.org/ebooks/38496
- *O Guarany*, tomo I: https://www.gutenberg.org/files/67724/67724-h/67724-h.htm
- *O Guarany*, tomo II: https://www.gutenberg.org/files/67725/67725-h/67725-h.htm

## Ações que ainda exigem revisão humana

1. Um revisor de conteúdo deve inspecionar cada texto limpo e o exemplar digitalizado, assinalando prefácio, notas, epígrafes, citações, legendas, ilustrações e materiais de terceiros.
2. Um revisor de direitos independente deve verificar a cadeia de direitos e registrar evidência externa por obra/edição.
3. Um terceiro responsável deve decidir separadamente sobre uso comercial e distribuição de checkpoints, quando aplicável.
4. O responsável pelo projeto deve criar um novo manifesto de aprovação somente após as decisões documentadas e assinadas. As decisões de aprovação não podem ser inferidas deste relatório.
5. Depois da aprovação, importar apenas textos limpos e autorizados, preservar os hashes, refazer os splits por obra/família e medir o BPE novamente.

**Estado final desta revisão:** 0 obras promovidas. 8 treino proposto, 2 holdouts propostos e 4 em HOLD; todas as 14 continuam em quarentena. Nenhum corpus ativo, peso, checkpoint, SFT ou estado de publicação foi alterado.

## Nota de validação técnica

A referência ausente `compareFractions` foi corrigida no `main` pelo commit `5a008c7c11b46d818223e6bcce2d510f822f22e5`. A validação geral da BACH no `main` passou no run `51273624221`; a falha anterior desta PR (`51272432351`) ocorreu antes dessa correção. A PR continua em draft e todos os direitos dos candidatos permanecem false até revisão humana independente.
