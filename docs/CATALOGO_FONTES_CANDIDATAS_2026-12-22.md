# Catálogo de fontes candidatas — 22/12/2026

Nenhum arquivo novo foi aprovado para treino. O ONNX preservado não foi alterado. O que não passou continua fora do corpus.

## O que já estava bloqueado

*Iracema* tem o erro `solidÕes`. *O Guarani* de 1857 foi localizado, mas o OCR está sujo e difere da edição de 1883, que também não entrou. A digitalização de *Ubirajara* de 1874 não tem texto legível. *Minha formação* continua fora por causa das citações de terceiros.

## Elementos de geometria, de Clairaut — separado, não aprovado

Arquivo: Gutenberg 78897, `https://www.gutenberg.org/cache/epub/78897/pg78897.txt`.

- SHA-256 do arquivo inteiro: `b8e01ae8599ce5349c687870fdec8d11919102e1a9917c1fb3a9ec666a5e4164`
- 249.558 bytes. Lisboa, Régia Oficina Tipográfica, 1772. Clairaut morreu em 1765. O tradutor, Joaquim Carneiro da Silva, viveu de 1727 a 1818. O prazo brasileiro dos dois já passou.

| Parte | Linhas | Bytes | SHA-256 | Decisão |
|---|---|---:|---|---|
| Dedicatória do tradutor a Pombal | 64–101 | 1.593 | `2c662c927c1b0fc9e77e93fe9553db7d3e3054b055d7770ed412a6a8960f4aad` | Texto do tradutor. Separada do tratado. |
| “Do editor” | 106–122 | 986 | `7cdfe28ae51032c019464b07d94e696d0950e82479db97756b9e94923b72b78e` | Fora. É o editor de 1772, não Clairaut nem o tradutor. |
| Prólogo | 139–276 | 8.147 | `1bf3cceffbf9884ed2d7ef6ff08b7042d596b3ef39e84fd3d0fed724a097e298` | Voz de Clairaut na tradução. Separado. |
| Partes I a III | 288–3420 | 127.992 | `bb5e516b68ce35baff5fde476baa44f4904f07a723075e91eee965167dac2960` | Numeracão completa: 75, 28 e 35 artigos, sem falta. Não aprovado. |
| Parte IV | 3438–5039 | 63.311 | `fcc0a94087dc4314710f62081eaa1eea0a55ac88a6e6f48965d795e0b0ee66b7` | Vai até o artigo LXXXIV, mas o artigo XVIII está escrito `VIII.` |
| Notas de transcrição | 5839–5844 | 226 | `896311c5b202f073a47f22e7694f8bf0dee64dfd1ed49e850decc2011bb825b9` | Fora. São dos revisores modernos. Dizem que corrigiram erros gráficos e criaram um índice. |

O tratado cita 14 estampas. No arquivo elas são só a marca `[Illustration]`, 24 vezes. Sem as figuras, a demonstração fica incompleta. O erro `VIII.` no lugar de XVIII impede a parte IV. Nada disso foi copiado para o corpus.

## Documentação do Python — a CC0 não cobre os arquivos de tradução

O arquivo `LICENSE` do ramo `main` de `python/python-docs-pt-br` é a CC0 1.0. Esse ramo não contém a documentação. Contém os scripts e o leia-me. A CC0 vale para esse material.

O ramo `3.13`, onde estão as traduções, não tem arquivo `LICENSE`. São 515 arquivos `.po`. O cabeçalho lido em `tutorial/introduction.po` e em `license.po` diz outra coisa:

- `Copyright (C) 2001-2026, Python Software Foundation`
- `This file is distributed under the same license as the Python package.`

Essa é a licença PSF versão 2. Ela permite uso comercial e obra derivada, desde que o aviso de copyright seja mantido. Não é CC0.

O acordo de contribuição diz que o tradutor cede a tradução à PSF sob CC0. Quem recebe o arquivo pronto recebe o aviso da PSF, não uma CC0 no lugar dele. A CC0 do acordo não apaga o inglês original, que continua no `msgid`.

Em 21 de dezembro de 2026, a versão 3.13 estava 59,01% traduzida: 49.921 de 79.185 segmentos. No tutorial amostrado, 99 de 121 segmentos de uma linha ainda estavam vazios. Usar o arquivo inteiro misturaria inglês e português.

Nenhum arquivo `.po` foi copiado para o corpus.

## Busca de novas fontes

Não apareceu no Gutenberg outro tratado de matemática em português com autor, tradutor e data conferidos. O dicionário de Cândido de Figueiredo não é um livro de matemática e não foi aberto. Um compêndio universitário de 2010 está à venda e foi recusado. Um método de português de 1857 está escrito em inglês e não serve como prosa explicativa brasileira.

## Decisão

O livro de Clairaut foi separado. As partes I a III estão numeradas, mas sem as estampas, e a parte IV tem um artigo mal numerado. Não entra. A CC0 da documentação Python vale para o ramo de ferramentas, não para os arquivos traduzidos, que declaram a licença PSF e ainda estão pela metade em inglês. Não entram. Não houve fonte nova aprovada. Nenhum treinamento foi iniciado.
