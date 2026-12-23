# Fila de revisão de obras brasileiras diversas — 23/12/2026

**Estado de todos os itens: HOLD / não autorizados para treinamento.** Esta lista serve para priorizar a inspeção de obras com autoria e gêneros diferentes dos textos que dominaram o corpus anterior. Nenhum livro foi baixado, aprovado ou incorporado ao corpus ativo por este documento.

## Base legal para a triagem

O art. 41 da Lei 9.610/1998 estabelece 70 anos de proteção patrimonial contados de 1º de janeiro do ano seguinte ao falecimento do autor. A data indicada abaixo é apenas uma estimativa de término do prazo da **obra original de autoria individual**. O art. 42 trata de coautoria indivisível a partir da morte do último coautor sobrevivente; o art. 43 trata de obra anônima/pseudônima; o art. 44 trata de obras audiovisuais e fotográficas. Traduções, ilustrações, notas, prefácios, introduções, organização editorial e arquivos digitalizados podem ter direitos próprios. A revisão do arquivo específico e da jurisdição brasileira continua obrigatória.

## Obras prioritárias

| Obra | Autor | Falecimento confirmado | Triagem do prazo da obra original | Próximo passo |
|---|---|---:|---:|---|
| O Cortiço | Aluísio Azevedo | 1913 | 01/01/1984 | O item Gutenberg 69187 já foi separado em quarentena; conferir o texto-fonte exato, epígrafes, prefácio, créditos e limpeza |
| Os Sertões | Euclides da Cunha | 1909 | 01/01/1980 | Localizar edição digital canônica, inspecionar mapas, notas, ilustrações, prefácio e OCR |
| A Falência | Júlia Lopes de Almeida | 1934 | 01/01/2005 | O item Gutenberg 69229 já está na fila de revisão; confirmar edição, ortografia, notas e quaisquer contribuições de terceiros |
| O Ateneu | Raul Pompeia | 1895 | 01/01/1966 | O item Gutenberg 68541 está em quarentena; há ilustrações associadas a uma edição posterior de 1905 que precisam ser excluídas ou licenciadas separadamente |
| A Pata da Gazela | José de Alencar | 1877 | 01/01/1948 | Localizar e conferir a edição digital exata; não reutilizar automaticamente imagens/introduções de uma edição moderna |
| A Moreninha | Joaquim Manuel de Macedo | 1882 | 01/01/1953 | Localizar texto de edição verificável e conferir metadados, notas e possíveis acréscimos editoriais |

**Cálculo:** para autor falecido em 1913, por exemplo, o prazo começa em 01/01/1914 e, se não houver fator especial, completa 70 anos em 31/12/1983; a triagem de domínio público patrimonial começa em 01/01/1984. Isso não é uma aprovação jurídica do arquivo digital.

## Evidências biográficas consultadas

- Aluísio Azevedo, falecimento em 21/01/1913 e publicação original de *O Cortiço* indicada em 1890: Academia Brasileira de Letras — https://www.academia.org.br/academicos/aluisio-azevedo/biografia
- Euclides da Cunha, falecimento em 15/08/1909; *Os Sertões* lançado em 1902: Academia Brasileira de Letras — https://www.academia.org.br/academicos/euclides-da-cunha/biografia
- Júlia Lopes de Almeida, 1862–1934: Biblioteca Digital de Literatura de Países Lusófonos/UFSC — https://literaturabrasileira.ufsc.br/autores?id=4425
- Raul Pompeia, falecimento em 25/12/1895; *O Ateneu* publicado em 1888: Academia Brasileira de Letras e BNDigital — https://www.academia.org.br/academicos/raul-pompeia/biografia ; https://bndigital.bn.gov.br/artigos/literatura-raul-pompeia-escritor-brasileiro/
- José de Alencar, falecimento em 12/12/1877; *A Pata da Gazela* publicada em 1870: Academia Brasileira de Letras e Academia Cearense de Letras — https://www.academia.org.br/academicos/jose-de-alencar/biografia ; https://academiacearensedeletras.org.br/membros/jose-de-alencar/
- Joaquim Manuel de Macedo, falecimento em 11/04/1882: Academia Brasileira de Letras — https://www.academia.org.br/academicos/joaquim-manuel-de-macedo

## Checklist obrigatório por arquivo

Antes de uma obra sair do HOLD:

1. Fixar URL canônica, ID de acervo, data de acesso e edição precisa (impressa/digital, editora, ano, volume).
2. Conferir autoria, coautoria, tradutor, data de falecimento de todos os titulares pertinentes e eventual pseudonímia.
3. Comparar a folha de rosto e o fac-símile com o texto OCR; registrar hash SHA-256 do arquivo bruto e do texto limpo.
4. Separar e excluir textos editoriais, prefácios, notas, introduções, epígrafes, imagens, ilustrações, mapas e materiais de terceiros sem permissão compatível.
5. Avaliar privacidade/dados pessoais e conteúdo alheio à obra.
6. Documentar fundamento legal, licença/evidência, atribuição e obrigações de reutilização.
7. Obter revisão humana independente de conteúdo e direitos; preencher o rights registry item a item e registrar permission_reference.
8. Somente depois marcar training/commercial/checkpoint-distribution permissions conforme a revisão, sem inferir aprovação pelo catálogo do Project Gutenberg ou pela disponibilidade gratuita.

A Biblioteca Nacional alerta que as condições de reutilização de arquivos digitais dependem do titular/estado dos direitos do item: https://bndigital.bn.gov.br/orientacoes-de-uso-de-arquivos-digitais/

**Resultado esperado:** aumentar o número de autorias e gêneros reais no treino, e reservar autores/obras inteiros e inéditos para validação e teste. Não dividir páginas da mesma obra em splits diferentes e não duplicar textos para inflar a contagem de tokens.
