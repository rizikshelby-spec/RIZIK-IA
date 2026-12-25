# Relatório da conversa solo da BACH — 25 de dezembro de 2026

Texto simples, para acompanhar pelo leitor de tela.
Sem perguntas ao Rizik. Resultados medidos, sem promessa de capacidade não medida.

## Resumo honesto

A BACH ainda não conversa normalmente pelo modelo neural próprio.
O que mudou nesta fase: saiu do bloqueio total de dados para um pipeline solo
funcionando, com dados licenciados reais, treino real e medição real.
O modelo aprendeu sinal mensurável, mas as respostas ainda são fragmentadas.
Quem responde bem hoje continua sendo o roteador determinístico de regras,
que acerta o que conhece e não responde o resto.

## Como ela conversava antes

Teste próprio com 10 perguntas comuns, fora dos 31 casos congelados.
O caminho neural aprovado retornou vazio nas 10, porque não existe modelo
conversacional aprovado.
O roteador de regras respondeu 4 de 10. Exemplos reais:
Usuário: Oi, tudo bem?
BACH: Bom dia! Como está seu dia?
Usuário: O que você sabe fazer?
BACH: Posso conversar mantendo contexto, trazer sabedorias, provérbios e
parábolas, buscar links, pesquisar scripts, criar apps web, executar JS,
revisar textos e códigos, traduzir e pesquisar na web.
Usuário: Estou triste hoje.
BACH: Sinto muito que você esteja passando por isso agora. Se quiser
conversar sobre o que aconteceu ou pensar com calma no que fazer hoje,
estou por aqui.
Sem resposta do roteador: Qual é o seu nome? Quanto é 17 mais 25? Como faço
um bolo de cenoura simples? Me explica fotossíntese. Qual a capital da
França? Me ajuda a estudar matemática?
O modelo neural histórico tinha 0 de 23 tarefas de conteúdo no teste
independente registrado.

## O que foi feito nesta fase

Primeiro: pipeline de dados solo em scripts/solo_baixar_dados.py.
Baixa fatias de fontes com licença clara, limpa, remove duplicatas, filtra
padrões de dados pessoais e separa treino, validação e teste por hash,
sem vazamento.
Segundo: preflight solo em scripts/solo_preflight.py.
Barra fonte sem licença clara, sem obrigação registrada, sem revisão fixada
ou com hash divergente. Não afirma revisão independente.
Terceiro: treinador em scripts/solo_treinar_conversa.py.
Pré-treino e SFT com o Transformer e o Byte-BPE próprios da BACH, perda do
SFT só na resposta e no EOS, medição de validação e exemplos reais.
Quarto: testes offline em scripts/testar_solo_pipeline.py, passando.
Quinto: gargalos reais corrigidos no caminho: codificação BPE quadrática
tornou-se viável por palavra com cache; exemplos de SFT que não cabiam no
contexto passaram a ser aproveitados par a par.

## Dados usados, com licenças

Wikipédia em português, licença CC BY-SA 4.0, obrigação de atribuir à
Wikipédia e aos contribuidores. Baixados 6.000 artigos, aceitos 4.422,
treino 4.023, validação 183, teste 216. Revisão e SHA-256 no manifesto
data/manifesto-solo-dados.json.
GigaVerbo v3 SFT, subconjuntos general, instruct e system sem raciocínio,
licença Apache-2.0, obrigação de manter o aviso de licença. Dados
sintéticos gerados por modelo, origem registrada. Baixadas 36.000
conversas, aceitas 28.354, treino 25.603, validação 1.372, teste 1.379.
Nenhuma fonte não comercial entrou. Os 31 casos congelados não foram
usados em treino, validação, exemplos nem avaliação.

## Treino e números medidos

Modelo: Transformer próprio, 1.022.720 parâmetros, vocabulário 1.536,
contexto 256, largura 128, 4 camadas.
Pré-treino: 9.326.782 tokens de treino, 9,12 tokens por parâmetro,
2.000 passos. Perda de validação de 6,15 para 4,22.
SFT: 4.625 exemplos utilizáveis de treino e 247 de validação,
4.000 passos no total. Perda de validação de 5,26 para 3,81.
Computação: CPU pequena desta máquina, cerca de 32 minutos de treino
somando pré-treino e SFT, fora download e codificação.
Integridade e hashes em data/integrity-modelo-solo.json.
Relatório numérico completo em data/relatorio-treino-solo.json.
Os pesos ficaram fora do Git por tamanho e por ainda não estarem aprovados
para conversa normal.

## Como conversa depois, exemplos reais

Depois do SFT, temperatura 0,4, exemplos reais sem edição:
Usuário: O que você sabe fazer?
Modelo: Claro! Se quiser sobre você você posso te ajar seu the enejar uma
confornecer uma opções ou você eles você indicar você eu possa conforma de
Mamento!
Usuário: Me conta uma curiosidade sobre o Brasil.
Modelo: Claro! Para responderiores, posso ajudar você dizer você você
forção!
Usuário: Como faço um bolo de cenoura simples?
Modelo: Claro! Você está uma preocupo que se distura uma passo a passo.
Leitura honesta: o modelo aprendeu formato de assistente, palavras e
trechos de português, mas ainda inventa palavras, perde o sentido e não
responde ao conteúdo. Isso não é conversa normal e não foi aprovado.
Antes do treino, a saída era ruído sem palavras reconhecíveis na maior
parte. Houve aprendizagem real e mensurável; falta escala.

## Por que ainda não conversa bem

Primeiro: modelo pequeno demais para conversa geral. Um milhão de
parâmetros guarda pouco português e pouco conhecimento.
Segundo: dados ainda pequenos para a meta. Nove milhões de tokens de
pré-treino e 4.625 exemplos de SFT utilizáveis são começo, não suficiência.
Terceiro: contexto curto, 256 tokens, e vocabulário pequeno, 1.536.
Quarto: respostas do SFT são longas para o contexto; muito exemplo bom
ficou fora ou cortado.
Quinto: computação limitada. Nesta CPU, cada rodada completa leva cerca
de meia hora; escalar exige mais tempo ou GPU.

## Plano concreto e ordenado de expansão de capacidades

Etapa 1, conversa normal. Objetivo: responder perguntas comuns com sentido.
Dados: ampliar Wikipédia PT para pelo menos 50 mil artigos, somar
Portuguese-PD em domínio público e literatura em domínio público, mirar
100 milhões de tokens ou mais; SFT com 50 mil exemplos utilizáveis ou mais,
priorizando respostas curtas e médias.
Computação: modelo de 10 a 50 milhões de parâmetros pede GPU ou muitas
horas de CPU; nesta VM, treinar em fatias com checkpoint retomável.
Pronto nesta fase: pipeline, manifesto, preflight, treinador e medição.
Critério de saída: conjunto próprio de conversa com respostas coerentes
medidas, sem usar os 31 congelados.

Etapa 2, raciocínio e matemática. Objetivo: contas e problemas em passos.
Dados: subconjuntos math e reasoning do GigaVerbo, Apache-2.0, mais
problemas gerados por programa com resposta conferível.
Computação: SFT adicional e avaliação automática de resposta final.
Apoio já na main: MCTS, regressão simbólica, modelo de mundo e causal do
PR 342, e comandos de regra e plano do PR 343. Ligar ao roteador primeiro,
medir, depois ensinar o modelo a chamar essas ferramentas.

Etapa 3, código. Objetivo: escrever e corrigir código simples.
Dados: subconjunto code do GigaVerbo, Apache-2.0, mais repositórios com
licença permissiva registrada por arquivo.
Computação: SFT de código e testes executáveis em caixa de areia.
Apoio já na main: síntese de programa do PR 342 e análise de código do
PR 343.

Etapa 4, conhecimento com fonte. Objetivo: responder fato com citação.
Dados: Wikipédia PT e atos oficiais indexados para RAG, com licença e
atribuição registradas.
Computação: embeddings e índice local; sem treino grande.
Apoio já na main: embeddings PPMI mais SVD, reranker e MaxSim dos PRs 341
e 342. Ligar ao site de forma opcional e medida, sem quebrar a conversa.

Etapa 5, ferramentas e memória. Objetivo: usar calculadora, datas,
arquivos e memória local sozinha quando fizer sentido.
Dados: exemplos de chamada de ferramenta com resultado conferível.
Computação: pouca; é integração e teste.
Apoio já na main: bach_capacidades.js ligado no index.html pelo PR 343,
com comandos de capacidades, datas, regra, plano, memória local e análise
de código. Próximo passo coordenado: o roteador decidir sozinho quando
usar cada capacidade, com registro e teste de regressão da conversa.
Não sobrescrever index.html nem bach_capacidades.js sem conferir a main.

Etapa 6, aprendizado contínuo seguro. Objetivo: melhorar sem esquecer.
Dados: conversas novas com consentimento e licença registrada.
Computação: rodadas curtas de SFT com replay.
Apoio já na main: EWC mais replay, conformal, bandit, aprendizado ativo e
meta-aprendizado dos PRs 341 e 342. Usar primeiro como seleção e medição,
não como treino automático sem gate.

Etapa 7, multimodal quando viável. Objetivo: voz e imagem.
Dados: Common Voice em português para voz, com licença e privacidade
conferidas por versão; imagens só de fontes com licença clara por item.
Computação: a maior de todas; deixar por último.
Apoio já na main: voz MFCC mais DTW e OCR do PR 341. Medir cada um
separado antes de ligar na conversa.

## Comandos para repetir e escalar

Baixar dados maiores:
python3 scripts/solo_baixar_dados.py --saida dados_solo --wikipedia 50000 --conversas 40000
Conferir licenças e hashes:
python3 scripts/solo_preflight.py --dados dados_solo
Testar o pipeline:
python3 scripts/testar_solo_pipeline.py
Treinar:
python scripts/solo_treinar_conversa.py --dados dados_solo --saida artifacts/bach-solo --passos-pre 2000 --passos-sft 2000 --vocab 1536 --contexto 256 --largura 128 --camadas 4 --lote 8
Requer PyTorch em CPU. Para escalar, aumentar dados, largura, camadas e
passos na mesma proporção, sempre medindo validação e conversa real.

## Divergência com a main

Antes do envio, a main atual foi conferida. Ela avançou com os PRs 341,
342 e 343, de capacidades próprias ligadas ao site.
Os arquivos desta fase são novos e não sobrescrevem index.html,
bach_capacidades.js nem trabalho das capacidades.
A branch bach-caminho-solo continua sem merge, aguardando decisão do
proprietário no PR 337.
