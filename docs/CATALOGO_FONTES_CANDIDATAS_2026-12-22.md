# Catálogo de fontes candidatas — 22/12/2026

Auditoria de seleção. Nenhum arquivo novo foi aprovado. `training_permission` continua falso para todo item que não esteja no registro de 15/12. Nenhum treinamento foi preparado e o ONNX preservado não foi alterado.

Estar no Project Gutenberg, ou o autor ter morrido há mais de 70 anos, não aprova o arquivo. A regra do repositório exige a edição exata, a ausência de material de terceiros, o hash e a decisão item a item.

## Já aprovado

Doze obras, duas pessoas, um século: Machado de Assis (88% dos tokens de treino) e Lima Barreto (12%). Só romance e poesia. Não há diálogo, explicação, matemática nem programa. Medido em [50889912567](https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/50889912567): 1.080.113 tokens de treino.

## Já cabível, ainda fora do checkpoint

Onze atos oficiais federais estão catalogados em `data/legislacao_oficial_ptbr/manifest.json`, com base na Lei 9.610/1998, art. 8º, IV. A Lei 11.340/2006 permanece excluída. Isso ampliaria o gênero para norma e texto explicativo formal. Não amplia autores literários, diálogo, matemática nem programação. O texto baixado ainda não passou por conferência de cromado do site e hash no corpus ativo.

O OpenAssistant em português já usado tem 141.237 tokens de resposta e licença Apache-2.0. Há 779 pares de preferência separados, não usados no ajuste. Esse conjunto ensina formato de conversa, não a variedade brasileira que falta, e o ajuste anterior ficou em 0/31.

## Candidatos que mudariam o corpus

Todos bloqueados. A obra original pode estar em domínio público no Brasil; o arquivo encontrado não foi liberado.

| Obra | Autor | Falecimento | O que acrescentaria | Decisão |
|---|---|---|---|---|
| Iracema, eBook 67740 | José de Alencar | 1877 | Romance indianista, outro autor e outro gênero | Bloqueada. O arquivo do Gutenberg é a edição de 1890 com notícia biográfica e carta. Material de terceiros não separado. O rótulo americano de domínio público não vale como revisão brasileira. |
| O Guarani, Ubirajara, Cinco minutos, Como e porque sou romancista | José de Alencar | 1877 | Romance e um ensaio do próprio autor | Não inspecionados. Sem hash e sem corte de prefácio. A Pata da Gazela já está na quarentena anterior. |
| Minha formação | Joaquim Nabuco | 1910 | Memorial e prosa explicativa | Obra localizada no Gutenberg, arquivo não aberto. |
| Os Sertões | Euclides da Cunha | 1909 | Ensaio, outro gênero e outro lugar | Nenhum arquivo primário conferido. |
| Teatro de Martins Pena e Arthur Azevedo | Martins Pena, 1848; Arthur Azevedo, 1908 | 1848 e 1908 | Diálogo dramatúrgico, outra época | Nenhum texto limpo localizado. |
| Obras de Graciliano Ramos e Monteiro Lobato | Graciliano, 1953; Lobato, 1948 | 1953 e 1948 | Século XX, prosa e, no caso de Lobato, outro público | O prazo brasileiro do texto original já correu. Edição, ilustração e revisão posterior não foram separadas. Não há arquivo aprovado. |

Fora, por ainda estarem protegidas: Jorge Amado, Clarice Lispector, Carlos Drummond de Andrade, Guimarães Rosa, Manuel Bandeira e Rachel de Queiroz.

Eça de Queirós e Camilo Castelo Branco aumentariam o português europeu, não a variedade brasileira pedida. Também não foram inspecionados.

Os lotes Gutenberg já importados, Carolina, SciELO e Dataseek continuam na quarentena registrada em `docs/ESTADO_ATUAL_BACH.md`. Não são fontes novas.

## Matemática e programação

Nenhuma fonte passou.

- Manual, artigo e apostila têm autor. Não são ato oficial só por estarem num site público.
- Wikipedia, Wikilivros e Stack Overflow usam licença share-alike. Não entram num modelo de uso comercial sem revisão específica, que não foi feita.
- Código só serviria com licença MIT, BSD, Apache ou CC0 por repositório, arquivo de licença conferido e exclusão de GPL. Nenhum repositório foi auditado. Código também não substitui português explicativo.

## Ajuste conversacional

Não foi criado um SFT novo. Diálogo inventado por outro modelo não tem autoria humana e não pode ser atribuído a terceiros. O conjunto autorizado existente já foi testado e não produz resposta natural.

## Decisão

O treinamento novo não foi preparado. Falta arquivo aprovado de outro autor, de diálogo, de explicação fora da lei, de matemática e de programação. Repetir os doze livros, ou juntá-los apenas com as onze leis, não cumpre a diversidade pedida.
