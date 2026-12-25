# BACH: capacidades calculadas dentro do raciocínio, sem comando e sem resposta pronta

Documento de desenho e medição. Nada aqui promete capacidade sem medição.
Este trabalho é em frente separada. Não usa Kaggle. Não treina modelo.
Não faz merge. Não altera as branches bach-escala-t4-6m-20261225 nem
bach-t4-corpus-multikaggle-20261225. O pull request é rascunho.

## Estado relatado pelo proprietário em 25 de dezembro de 2026

Caminho solo, sem revisores. Só fontes com licença clara e manifesto.
O modelo intermediário tem 984.776 parâmetros. O pré-treino usou
19.964.794 tokens. A perda de validação foi 5,1151. O ajuste de conversa
usou 6.094 exemplos. A decodificação foi escolhida só na validação.
A avaliação lexical de 200 casos deu 1 acerto e foi usada só depois,
para medir. A conversa ainda não está normal.
A próxima escala preparada tem 5.918.720 parâmetros e piso de
118.374.400 tokens reais de treino. O corpus licenciado em escala foi
preparado e está sendo dividido para preflight no Kaggle, em outra frente.
A avaliação de 200 só mede. Ela nunca treina e nunca escolhe configuração.
Casos congelados ficam fora. Nenhuma mensagem pronta entra como resposta
da BACH.

Estes números são o estado relatado. Eles não foram remedidos nesta frente.

## Mapa do que já existe

Primeiro, o pull request 341, já mesclado. Ele trouxe capacidades próprias
locais: embeddings treinados no corpus da BACH por coocorrência e SVD,
reranker aprendido, voz por MFCC e DTW, segmentação para OCR, bandit UCB,
aprendizado ativo, dependências de código, datas em português, resolvedor
de restrições e portão de qualidade. É cálculo e aprendizado local, sem
outra IA.

Segundo, o pull request 342, já mesclado. Ele trouxe atenção multi-cabeça,
aprendizado contínuo com EWC e replay, predição conformal, calibração,
busca MCTS, síntese de programa por exemplos, regressão simbólica, modelo
de mundo, otimização bayesiana, inferência causal, busca MaxSim e
meta-aprendizado. Também é cálculo local.

Terceiro, o pull request 343, já mesclado. Ele ligou as camadas ao site por
uma ponte opcional, bach_capacidades.js. O limite atual é claro: a ponte só
age em pedido explícito, como comando de capacidades, montar plano, lembrar
que, descobrir regra e analisar código. Na conversa comum, ela devolve nulo
e não participa do raciocínio.

Quarto, o pull request 347, aberto e em rascunho, sem merge. Ele tira
mensagens prontas da conversa e deixa a conversa comum seguir o caminho
generativo. Ele cria bach_calculo.js, conta conferível calculada da entrada.
Ele mantém as capacidades calculadas. O próprio texto dele diz que o modelo
neural ainda não está aprovado para conversa normal.

Quinto, o pull request 348, aberto e em rascunho, sem merge. Ele torna a
conversa natural o caminho padrão, sem comandos e sem fallback enlatado.
Ele mexe na ponte de capacidades e no roteamento, e adiciona medição da
conversa natural. Se a geração própria não produz resposta, a falha aparece,
em vez de ser escondida por resposta pronta antiga.

Sexto, o pull request 350, aberto e em rascunho, sem merge. Ele junta os
pull requests 347 e 348 e relata medição: perda de validação de 3,45 para
2,22 e avaliação de 200 perguntas de 14 para 24 acertos, só como medição.
Ele também relata RAG opcional com fonte e recuperação top-5 de 93,5 por
cento. O próprio texto diz que a conversa ainda não está normal nem
aprovada e que não há merge sem decisão do proprietário.

Leitura do conjunto. As peças de cálculo existem. A conversa sem prontas
está em rascunho. O que falta é a ligação interna: a BACH perceber sozinha,
durante o raciocínio, quando uma capacidade calculada ajuda, usar o resultado
como evidência e deixar o gerador próprio responder com as palavras dele.
Sem comando do usuário. Sem texto enlatado como resposta.

## Desenho mínimo proposto

Nome de trabalho: roteador interno de evidência calculada. Arquivo novo,
por exemplo bach_evidencia.js, sem editar mente.js nem módulos de
consciência. A ponte atual continua existindo. O roteador novo só entra
atrás de chave local desligada por padrão, até a medição aprovar.

Passo um, detectar necessidade. Antes de gerar, um classificador local e
auditável olha a mensagem e o contexto curto. Ele marca, com pontuação,
se há sinal de conta, data, regra por exemplos, plano composto, memória
pedida antes, código, ou afirmação factual que pede fonte. Sem sinal
forte, nada muda: conversa comum segue direto ao gerador.

Passo dois, calcular e devolver evidência, não resposta. A capacidade
acionada devolve um registro estruturado: tipo, valor calculado, entradas
usadas, fonte quando houver, e confiança. Exemplo: para uma data, o
registro traz a data calculada e o prazo. Para uma conta, traz o resultado
e a expressão conferida. Para busca, traz trechos com fonte e pontuação.
Nenhum registro traz frase pronta para ser exibida.

Passo três, gerar com evidência. O gerador próprio recebe a evidência como
contexto interno marcado, separado da fala do usuário. A resposta final é
gerada pela BACH. Se o gerador ainda não consegue usar o contexto, isso
aparece na medição, e não é disfarçado com texto pronto.

Passo quatro, conferir antes de mostrar. O crítico local confere se números
da resposta batem com a evidência, se há afirmação sem fonte, se há
contradição com a memória e se a confiança está calibrada. Se a evidência
é fraca ou o crítico reprova, as saídas honestas são pedir esclarecimento,
declarar incerteza gerada pela própria BACH, ou mostrar a falha. Nunca
substituir por mensagem enlatada.

Passo cinco, registrar para medir. Cada acionamento grava localmente o tipo,
a pontuação do detector, a evidência resumida, o veredito do crítico e a
latência. Sem segredo e sem dado pessoal desnecessário. Esse registro é a
base das métricas abaixo e pode ser apagado pelo usuário.

## Implantação em estágios, cada um com porta de medição

Estágio zero, sombra. O roteador roda em paralelo e só registra o que teria
feito. A resposta não muda. Mede-se precisão e revocação do detector,
falso acionamento em conversa comum e latência adicionada. Se o falso
acionamento for alto, o desenho volta para ajuste de limiar usando só o
conjunto de validação, nunca a avaliação de 200.

Estágio um, só conferência. O crítico passa a poder barrar número que não
bate com a evidência e afirmação sem fonte. A evidência ainda não entra no
contexto do gerador. Mede-se quantas respostas ruins foram barradas e
quantas respostas boas foram barradas por engano.

Estágio dois, evidência no contexto. A evidência calculada entra no gerador,
atrás de chave local. Mede-se o ganho real em perguntas que precisam de
cálculo, data, memória ou fonte, comparando com o mesmo sistema sem a
evidência, nos mesmos casos de validação.

Nenhum estágio avança por opinião. Cada um avança se a métrica dele passar
da porta combinada antes do teste e se não houver regressão nas outras.

## Testes medíveis propostos

Conjuntos separados e com manifesto de origem e licença, quando houver dado
externo. Conjunto de desenvolvimento para construir. Conjunto de validação
para escolher limiar e configuração. Avaliação de 200 só para medir no fim,
sem treinar, sem escolher configuração e sem casos congelados dentro.
Se um caso da avaliação de 200 for usado para ajustar algo, ele deixa de
ser medição limpa e isso precisa ser declarado.

Teste um, detector. Casos rotulados por tipo de necessidade e casos de
conversa comum sem necessidade. Métricas: precisão, revocação e falso
acionamento por tipo. Porta sugerida para sair da sombra: falso acionamento
em conversa comum abaixo de 2 por cento e revocação acima de 80 por cento
nos tipos conta e data, que são os mais conferíveis. Porta é proposta para
decisão do proprietário, não promessa de resultado.

Teste dois, cálculo conferível. Contas, datas e regras por exemplos com
resposta conhecida por construção. Métrica: acerto exato do valor calculado
e acerto do valor citado na resposta gerada, medidos separados. Isso separa
erro de cálculo de erro de geração.

Teste três, fonte e afirmação. Perguntas factuais com trecho de fonte
conhecido e perguntas sem fonte disponível. Métricas: recuperação correta
no topo, afirmação sem fonte na resposta e abstenção correta quando não há
fonte. Sem fonte, a conduta esperada é incerteza declarada, não invenção.

Teste quatro, memória. Fato dito antes, depois perguntas com paráfrase e
fato novo que substitui o antigo. Métricas: lembrança correta, conflito
resolvido pelo fato mais novo e esquecimento quando pedido. Também medir
retenção de fato antigo depois de aprender fato novo.

Teste cinco, conversa comum sem regressão. Mesma medição de conversa antes
e depois, com a avaliação de 200 só medindo. Métrica: acertos, falhas
expostas e tempo de resposta. Se cair além da tolerância combinada, o
estágio não avança.

Teste seis, custo. Latência por mensagem no aparelho, percentis 50 e 95,
por estágio. Orçamento explícito: estourou o orçamento, o roteador desliga
naquela mensagem e a conversa segue sem ele, com registro do desligamento.

Teste sete, regra só BACH. A auditoria automática contra IA externa roda no
teste do módulo novo, como já acontece nas camadas atuais. Qualquer chamada
a modelo ou API de terceiros reprova o teste.

## Riscos

Risco um, detector acionando à toa e poluindo a conversa. Mitigação: sombra
primeiro, limiar escolhido na validação e porta de falso acionamento.

Risco dois, gerador ignorar ou copiar errado a evidência, porque a conversa
ainda não está normal. Mitigação: medir cálculo e citação separados, crítico
conferindo número, e não esconder falha com texto pronto.

Risco três, evidência virar resposta enlatada disfarçada. Mitigação: registro
estruturado sem frase de exibição, resposta sempre gerada, e teste que
procura igualdade longa entre evidência e resposta final.

Risco quatro, memória guardar fato errado e repetir depois. Mitigação: só
fato explícito ou confirmado consolida, origem registrada, esquecimento
funcionando e conflito resolvido pelo mais novo.

Risco cinco, latência no celular. Mitigação: orçamento por etapa, cálculo
pesado só com sinal forte e desligamento automático com registro.

Risco seis, contaminação da medição. Mitigação: avaliação de 200 só no fim,
casos congelados fora, manifesto de conjuntos e declaração se algo vazar
para ajuste.

Risco sete, atrapalhar a outra frente. Mitigação: arquivo novo, branch
própria, pull request em rascunho, sem merge, sem tocar nas branches de
escala e corpus, sem Kaggle e sem treino nesta frente.

## Resultado concreto desta etapa

Mapa conferido dos pull requests 341, 342, 343, 347, 348 e 350, com estado
de cada um. Desenho mínimo do roteador interno de evidência calculada em
três estágios com porta de medição. Sete testes medíveis com métrica e
conduta esperada. Riscos nomeados com mitigação. Nenhuma capacidade nova
prometida, porque nada foi medido ainda nesta frente.

## Próximo passo

Decisão do proprietário sobre as portas do estágio zero: limite de falso
acionamento, revocação mínima e orçamento de latência. Com isso decidido,
a implementação do estágio zero, só sombra e só registro, pode ser feita em
arquivo novo e pull request em rascunho, sem merge, para medir antes de
qualquer mudança na resposta da BACH.
