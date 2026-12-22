# Catálogo de fontes candidatas — 22/12/2026

Nenhum arquivo novo foi aprovado para treino. O ONNX preservado não foi alterado. Estar no Gutenberg ou o autor ter morrido há mais de 70 anos não libera a edição.

## Iracema — eBook 67740, inspecionado

Arquivo baixado de `https://www.gutenberg.org/cache/epub/67740/pg67740.txt`.

- SHA-256 do arquivo inteiro: `e19bbd57aa2fff7715832b52e1c28562d8bdc4a908515609a6f638799d916bac`
- 208.019 bytes. Marcadores de início e fim do Gutenberg presentes. Crédito de transcrição: Laura Natal Rodrigues, a partir de imagens do Hathi Trust.
- Edição de origem: Lisboa, Companhia Nacional Editora, 1890. José de Alencar morreu em 1877; o romance original está em domínio público no Brasil. Esta cópia não.

Separação feita no arquivo, sem copiar o texto para o corpus:

| Parte | Linhas | Bytes | SHA-256 | Decisão |
|---|---|---:|---|---|
| Capa, licença e créditos do Gutenberg | 1–28 e 4640–fim | 903 + 18.492 | cabeçalho `42b3f90511e38436…`; cauda `296f8b0f8c38e046…` | Fora. Material da plataforma. |
| Notícia biográfica | 124–357 | 13.109 | `e6521cd2e067e50ffab696fe92cd1b9d0b3792a027db485ba53e695349b85ee5` | Fora. Termina com “Do Diccionario Popular”. Não é texto de Alencar. |
| Dedicatória “Meu amigo”, maio de 1865, assinada J. de Alencar | 362–451 | 3.884 | `892b89321bd362fbdf1ee6405b11e3f711946b4c019010e8e1f34d671400ffd3` | Texto do autor, mas é prefácio. Fica separado do romance. |
| Romance, capítulos I a XXXIII | 456–3808 | 126.608 | `e67f32c62339def95886c88b0df9eaaa8091f39bd9b3ec9b8247a0ba57a312c1` | Íntegro na numeração: os 33 capítulos estão em ordem e nenhum falta. Não aprovado. |
| Notas | 3809–4409 | 27.455 | `20e26fcce69588311867f20c5dcea587c1b684b9ae93feb8fa3aff05dcf16534` | Fora. Misturam glossário do autor com citações de terceiros. |
| Carta ao Dr. Jaguaribe | 4410–4638 | 11.562 | `c8a263e501b36039b876da346d8af1264d0984eb139ed1b9c64db276788eb31d` | Texto do autor, separado. Não entra como romance. |

Integridade do romance separado: há um defeito de leitura, a palavra `solidÕes`. Um arquivo com erro de transcrição não passa no gate de integridade. `training_permission` permanece falso.

## Outras obras — abertas o suficiente para ver o obstáculo, não aprovadas

| Obra | Arquivo | O que a inspeção viu | Decisão |
|---|---|---|---|
| O Guarani, tomo 1 | Gutenberg 67724, edição Garnier, 1883 | Capa do editor, a frase “Ficão reservados os direitos de propriedade” e o prólogo “Ao leitor”. O romance começa depois. O tomo 2 não foi aberto. | Bloqueado. Falta separar os dois tomos e conferir a transcrição. |
| Ubirajara | Gutenberg 38496 | Capa da Francisco Alves, 1911, e marca de ilustração. Edição póstuma, 34 anos depois da morte do autor. | Bloqueado. A lenda ainda não foi isolada da capa e de eventual aparato. |
| Minha formação | Gutenberg 76030, Garnier, 1900 | Prefácio do próprio Nabuco e anúncio de outro livro com preço. Nabuco morreu em 1910. | Bloqueado até cortar a capa e revisar o miolo. A edição da Câmara de 2019 fica de fora: traz ensaio de Evaldo Cabral de Mello. |
| Os Sertões | nenhum arquivo primário aberto | Só aparece citado dentro do ensaio moderno acima. | Não localizado. Não entra. |
| Teatro de Martins Pena e Arthur Azevedo | nenhum texto limpo | O eBook 49605 é crítica em inglês, de Isaac Goldberg, não é a peça. | Não localizado. Não entra. |

## Matemática

Nenhuma fonte primária foi aceita. Apostila e livro escolar têm autor. A frase “permitida a reprodução desde que citada a fonte” não autoriza treino comercial. Tradução antiga de matemática esbarra no direito do tradutor. O caminho compatível que resta, por enquanto, é enunciado escrito pelo dono do projeto, com autoria declarada.

## Programação

Candidato localizado, não ingerido: a tradução brasileira da documentação do Python, em `https://github.com/python/python-docs-pt-br`. A página publicada diz licença PSF versão 2, com exemplos em BSD de cláusula zero. O acordo de tradução fala em CC0. As duas informações precisam ser conciliadas no arquivo de licença antes de qualquer uso. Não houve cópia do repositório.

## Plano do SFT original

Não há exemplos de treino novos. Um exemplo só entra se o dono do projeto o escrever, ou assumir a frase como sua, com data e a marca de texto original. Não se atribui fala a Alencar, Nabuco ou a outra pessoa.

O conjunto precisa cobrir, em separado: conversa cotidiana, explicação curta, conta com o resultado visível, trecho pequeno de programa, continuação de um diálogo já começado e recusa quando a resposta não está no contexto. Cada item guarda pergunta, resposta, autoria, data e origem. Validação e teste ficam de fora do ajuste.

Esse plano não substitui os 43 milhões de tokens que faltam ao pré-treino. Também não autoriza gerar um pacote com outro modelo e chamá-lo de humano.

## Decisão

O romance de Iracema foi separado e os 33 capítulos estão completos, mas o defeito `solidÕes` impede a aprovação. As outras obras continuam bloqueadas ou não foram encontradas limpas. Matemática e programação não têm arquivo liberado. O treinamento não foi preparado.
