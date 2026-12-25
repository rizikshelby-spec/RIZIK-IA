# Candidatos em português com licença clara para a BACH

Data: 25 de dezembro de 2026.
Texto simples, para acompanhar pelo leitor de tela.
Pesquisa e seleção feitas por Muse. Rizik não precisa revisar nem escrever nada.

## Aviso honesto antes da lista

Não existe um conjunto que dê autorização absoluta de tudo sem nenhuma obrigação.
Toda licença aberta tem pelo menos uma obrigação simples, como manter o aviso de licença ou citar a fonte.
O que existe, e é o que eu selecionei, é fonte com permissão clara de treinar, usar comercialmente e distribuir, cumprindo obrigações que eu registro e cumpro no projeto por você.
Fonte com licença não comercial ficou fora. Fonte com origem duvidosa ficou fora ou marcada com ressalva.

## Candidatos aprovados para pré-treino

Candidato 1: Portuguese-PD, da PleIAs.
O que é: coleção de livros e periódicos em português em domínio público.
Tamanho: 7.840 títulos, cerca de 672 milhões de palavras, 3,32 GB.
Licença e base: domínio público. Critério dos organizadores: autor morto há mais de 70 anos e, nesta versão, títulos publicados antes de 1884.
Permite: treinar, usar comercialmente e distribuir.
Obrigação: nenhuma de licença. Manter registro de origem no manifesto.
Ponto de atenção: português antigo em parte do material. Bom para escala e literatura, não basta sozinho para português atual.
Veredito: aprovado como base principal de escala do caminho solo.
Fonte: https://huggingface.co/datasets/PleIAs/Portuguese-PD

Candidato 2: Wikipédia em português.
O que é: artigos atuais em português, linguagem moderna e conhecimento geral.
Licença: CC BY-SA 4.0.
Permite: treinar, usar comercialmente e distribuir.
Obrigações: citar a fonte e, se redistribuir o texto adaptado, usar a mesma licença no material adaptado.
Ponto de atenção: a obrigação de compartilhar igual vale para o texto redistribuído. Os pesos do modelo não são o texto, mas o registro de atribuição precisa acompanhar o projeto.
Veredito: aprovado, com atribuição registrada por Muse.
Fonte dos dumps: https://dumps.wikimedia.org/ptwiki/latest/

Candidato 3: Wikisource em português e Project Gutenberg em português.
O que é: literatura em domínio público, incluindo clássicos brasileiros.
Licença e base: obras em domínio público no Brasil quando o autor morreu há mais de 70 anos. Contribuições do Wikisource são CC BY-SA.
Permite: treinar, usar comercialmente e distribuir.
Obrigações: verificar autor e ano de morte um a um, o que Muse faz automaticamente, e retirar cabeçalhos e marcas do Gutenberg.
Ponto de atenção: tradução e edição modernas podem ter direito próprio. Só entra obra com autor e tradutor em domínio público.
Veredito: aprovado, obra a obra, com verificação automática.

Candidato 4: atos oficiais brasileiros.
O que é: Constituição, leis e códigos do Portal da Legislação.
Base: Lei nº 9.610 de 1998, artigo 8º. Texto de lei não é protegido por direito autoral.
Permite: treinar, usar comercialmente e distribuir.
Obrigação: nenhuma de licença. Manter snapshot e hash.
Veredito: já aprovado e já arquivado no projeto, 11 atos com hash.

## Candidatos aprovados para conversa e instruções, etapa SFT

Candidato 5: GigaVerbo SFT, do projeto Polygl0t.
O que é: instruções e respostas em português para treinar o comportamento de assistente.
Tamanho da versão 2: cerca de 4 milhões de exemplos, 2,1 bilhões de tokens. Existe versão 3 mais nova.
Licença: Apache-2.0.
Permite: treinar, usar comercialmente e distribuir, mantendo o aviso de licença.
Ponto de atenção: dados sintéticos gerados por modelo de linguagem. A licença declarada é Apache-2.0, mas Muse registra a origem sintética no manifesto e filtra qualidade e privacidade antes de usar.
Veredito: aprovado como fonte principal de SFT, com filtro automático. Usar só uma fatia do tamanho do modelo, não os 4 milhões de uma vez.
Fonte: https://huggingface.co/datasets/Polygl0t/gigaverbo-v2-sft

Candidato 6: OASST1 e OASST2, parte em português.
O que é: diálogos humanos reais.
Licença: Apache-2.0.
Permite: treinar, usar comercialmente e distribuir, mantendo o aviso de licença.
Ponto de atenção: pouco material em português e necessidade de filtro de privacidade.
Veredito: aprovado como complemento humano, após filtro. Já está no projeto com hash.

## Candidatos com ressalva, não usar como base limpa

FineWeb-2 em português e GigaVerbo de pré-treino:
São enormes e bons tecnicamente. O FineWeb-2 português tem cerca de 105 bilhões de palavras.
A licença declarada é ODC-By 1.0, que permite uso comercial com atribuição.
Ressalva importante: a ODC-By cobre o banco de dados organizado, não apaga o direito autoral de cada página da web coletada.
Para o caminho solo limpo, eles não são a base principal.
Podem ser estudados depois, com decisão consciente de risco, nunca como autorização total.

## Candidatos reprovados

Alpaca e traduções dele: licença CC BY-NC, não comercial. Fora.
Aya, da Cohere: licença CC BY-NC, não comercial. Fora para uso comercial.
Conjuntos mistos sem licença por fatia: fora, porque uma fatia não comercial contamina o conjunto.
Texto de site, notícia, livro atual ou rede social sem licença: fora.

## Combinação recomendada para a BACH solo

Pré-treino: Portuguese-PD para escala, Wikipédia em português para linguagem atual, literatura em domínio público para qualidade de texto, atos oficiais para português jurídico.
Conversa: fatia filtrada do GigaVerbo SFT mais OASST em português filtrado.
Tudo com manifesto automático: fonte, licença, obrigação, hash e data de verificação.

Com essa combinação, escala deixa de ser o problema.
O limite passa a ser computação e tamanho do modelo, não permissão.

## Tudo que precisa arrumar no projeto

Primeiro: registrar a decisão do caminho solo nos documentos do repositório, sem apagar o histórico das revisões independentes.
Segundo: criar o manifesto solo com fonte, licença, obrigação e hash de cada conjunto.
Terceiro: baixar Portuguese-PD e Wikipédia em português, limpar, deduplicar e separar treino, validação e teste sem vazamento.
Quarto: manter os 31 casos congelados fora de treino, RAG, embeddings e exemplos.
Quinto: filtrar GigaVerbo SFT e OASST por privacidade, qualidade e tamanho.
Sexto: ajustar o tamanho do modelo aos tokens realmente usados, respeitando a regra de 20 tokens por parâmetro ou registrando nova regra com justificativa.
Sétimo: corrigir o preflight para o caminho solo: ele deve barrar fonte sem licença clara, não exigir revisor onde a regra nova não exige.
Oitavo: treinar um modelo menor primeiro, medir aprendizagem com perda de validação e tarefas, e só aumentar depois.
Nono: registrar atribuições das licenças CC BY-SA, Apache-2.0 e ODC-By quando aplicável, em arquivo de avisos do projeto.
Décimo: publicar pesos só com a ficha do modelo dizendo fontes, licenças e limites, sem afirmar revisão independente que não houve.

Nenhum desses passos exige Rizik escrever ou revisar documento.
