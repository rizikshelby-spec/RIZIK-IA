# BACH caminho solo — sem depender de revisores

Data: 25 de dezembro de 2026.
Texto simples, para acompanhar pelo leitor de tela.
Preparado por Muse, a pedido de Rizik.
Rizik não precisa escrever nem revisar documento nenhum para este caminho funcionar.

## A mudança

A regra antiga da BACH exigia 3 revisores humanos independentes por documento.
Essa regra era do próprio projeto. Não era uma lei.
A partir desta decisão, o projeto passa a ter dois caminhos separados:

Caminho solo, que começa agora:
Rizik cria a IA sozinho, com verificação automática feita por Muse.
Só entram fontes com direito claro e verificável por critério objetivo.
Nenhum revisor é necessário. Ninguém precisa escrever ou mandar áudio.

Caminho completo, para o futuro, se Rizik quiser:
Revisão independente continua existindo como opção para uso comercial amplo e distribuição pública de pesos.
Nada do caminho antigo é apagado. Os registros continuam verdadeiros: 0 pareceres independentes concluídos.

O que não muda:
Nenhum parecer independente é inventado.
Nenhuma fonte sem direito claro entra disfarçada.
Aceite de revisora não vira aprovação.

## Critérios objetivos do caminho solo

Primeiro critério: obra literária de autor morto há mais de 70 anos.
No Brasil, o direito patrimonial dura 70 anos após a morte do autor, contados de 1º de janeiro do ano seguinte.
Todos os autores literários dos 44 documentos morreram antes de 1956.
Exemplos: Machado de Assis morreu em 1908. Lima Barreto em 1922. Júlia Lopes de Almeida em 1934. Coelho Neto em 1934. Affonso Celso em 1938.
Portanto, essas obras estão em domínio público no Brasil.
Cuidado mantido: edição moderna, tradução recente, prefácio e notas de terceiros podem ter direito próprio. Por isso só entram os textos exatos já conferidos por hash, sem acréscimos modernos.

Segundo critério: atos oficiais.
A Lei nº 9.610 de 1998, artigo 8º, diz que textos de leis e atos oficiais não são objeto de proteção de direito autoral.
Os 11 atos oficiais entram com o snapshot e os hashes já arquivados.

Terceiro critério: dados com licença permissiva clara.
OASST1 e OASST2 têm licença Apache-2.0 registrada.
Eles só entram depois de filtro automático de privacidade e qualidade, feito por Muse.
Licença Apache-2.0 permite uso, modificação e distribuição, mantendo avisos de licença.

## O que entra agora

Textos Gutenberg exatos já reconstruídos e conferidos por hash: 28.
Atos oficiais com snapshot e hash: 11.
Total de documentos de texto liberados para o caminho solo: 39.
Tamanho aproximado: 10,2 milhões de caracteres, cerca de 2,5 milhões de tokens.

Ficam fora por enquanto:
O Atheneu, Innocencia e Ubirajara, porque o texto exato ainda não foi reconstruído.
Eles entram quando houver snapshot novo com hash próprio, feito por Muse, sem Rizik escrever nada.

OASST1 e OASST2: entram na etapa de conversa somente após filtro de privacidade e qualidade.

## O que ainda falta, com honestidade

Mudar a regra resolve a dependência de revisores. Não resolve tamanho de dados sozinha.
Com cerca de 2,5 milhões de tokens, o modelo atual de 2,2 milhões de parâmetros continua grande demais para a regra de 20 tokens por parâmetro do projeto.
Duas saídas, e Muse faz as duas sem Rizik escrever nada:
Primeira: ampliar o corpus solo com mais obras em domínio público em português, verificando autor e ano de morte um a um.
Segunda: começar com um modelo menor, do tamanho que os dados atuais sustentam, e crescer depois.
A recomendação é fazer as duas: ampliar o corpus e treinar primeiro um modelo menor que aprenda de verdade.

Também continua faltando conversa suficiente para a etapa de assistente.
O OASST em português é pequeno para a meta atual.
Saídas solo: usar os diálogos licenciados após filtro, gerar dados sintéticos a partir de fontes permitidas com registro de origem, e escrever diálogos originais do projeto.
Dado sintético de outro modelo pode ter restrição nos termos daquele modelo. Por isso a origem precisa ser registrada e permitida.

## Nova regra de registro

Cada documento do caminho solo ganha uma ficha automática com:
Título, autor, ano de morte do autor ou licença, fonte, hash do arquivo exato e data da verificação.
A ficha diz a verdade: verificação do proprietário com apoio de Muse.
A ficha nunca diz revisão independente quando não houve.

## Próximos passos que Muse faz sozinho

Primeiro: gerar o manifesto do corpus solo com os 39 documentos e hashes.
Segundo: ampliar o corpus com obras em domínio público em português até a meta de tokens do modelo escolhido.
Terceiro: filtrar OASST1 e OASST2 por privacidade e qualidade.
Quarto: ajustar o tamanho do modelo aos dados e preparar o treino.
Quinto: treinar, medir aprendizagem e só então avaliar.

Rizik não precisa escrever, revisar ou chamar ninguém em nenhuma dessas etapas.
A única decisão dele já foi tomada: seguir pelo caminho solo.
