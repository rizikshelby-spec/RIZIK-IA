/* BACH AI — Base curada compartilhada entre inferência local e treinamento em nuvem.
 * Intenções são classes de roteamento; estes exemplos não são corpus de pré-treinamento de linguagem.
 * Dados sensíveis e exemplos duplicados por normalização são descartados.
 */
import { INTENCOES, norm } from "./neural_core.mjs?v=84";

const BASE_BRUTA = [
  [
    "oi",
    "saudacao"
  ],
  [
    "ola",
    "saudacao"
  ],
  [
    "bom dia",
    "saudacao"
  ],
  [
    "boa tarde",
    "saudacao"
  ],
  [
    "boa noite",
    "saudacao"
  ],
  [
    "e ai tudo bem",
    "saudacao"
  ],
  [
    "aqui ta tudo bem",
    "saudacao"
  ],
  [
    "to bem e vc",
    "saudacao"
  ],
  [
    "como voce esta",
    "saudacao"
  ],
  [
    "oie bach",
    "saudacao"
  ],
  [
    "o que voce sabe fazer",
    "habilidades"
  ],
  [
    "no oq vc sabe",
    "habilidades"
  ],
  [
    "no oq vc sabe fazer",
    "habilidades"
  ],
  [
    "me fala oq vc entende",
    "habilidades"
  ],
  [
    "do que voce entende",
    "habilidades"
  ],
  [
    "para que voce serve",
    "habilidades"
  ],
  [
    "quais sao suas funcoes",
    "habilidades"
  ],
  [
    "vc auto corrige",
    "habilidades"
  ],
  [
    "como funciona sua autocorrecao",
    "habilidades"
  ],
  [
    "pesquise sobre buraco negro",
    "pesquisa"
  ],
  [
    "pesquisa como melhorar uma ia sozinha",
    "pesquisa"
  ],
  [
    "quem foi adao e eva",
    "pesquisa"
  ],
  [
    "qm foi eva",
    "pesquisa"
  ],
  [
    "qm foi adam",
    "pesquisa"
  ],
  [
    "o que e fotossintese",
    "pesquisa"
  ],
  [
    "me fala do sol",
    "pesquisa"
  ],
  [
    "qual a distancia da terra ate marte",
    "pesquisa"
  ],
  [
    "historia da segunda guerra",
    "pesquisa"
  ],
  [
    "quem inventou o aviao",
    "pesquisa"
  ],
  [
    "oq eu queria era para vc pesquisar",
    "pesquisa"
  ],
  [
    "cria um app de pomodoro",
    "criar_app"
  ],
  [
    "faz um aplicativo de notas",
    "criar_app"
  ],
  [
    "crie um jogo da cobrinha",
    "criar_app"
  ],
  [
    "cria uma calculadora html",
    "criar_app"
  ],
  [
    "abre meu painel de gastos",
    "criar_app"
  ],
  [
    "quero criar um app",
    "criar_app"
  ],
  [
    "como usar termux",
    "termux_dev"
  ],
  [
    "instalar python no termux",
    "termux_dev"
  ],
  [
    "abre terminal do termux aqui",
    "termux_dev"
  ],
  [
    "abre o terminal",
    "termux_dev"
  ],
  [
    "como criar script sh",
    "termux_dev"
  ],
  [
    "o que e uma funcao em javascript",
    "termux_dev"
  ],
  [
    "me ajuda a programar em python",
    "termux_dev"
  ],
  [
    "revisar esse codigo js",
    "termux_dev"
  ],
  [
    "voce errou",
    "reclamacao"
  ],
  [
    "respondeu errado",
    "reclamacao"
  ],
  [
    "nada a ver isso",
    "reclamacao"
  ],
  [
    "voce nao entende nada",
    "reclamacao"
  ],
  [
    "nunca entende nada",
    "reclamacao"
  ],
  [
    "vc e burro",
    "reclamacao"
  ],
  [
    "para de errar",
    "reclamacao"
  ],
  [
    "pse entt nao fala bosta",
    "reclamacao"
  ],
  [
    "pqp que erro",
    "reclamacao"
  ],
  [
    "so foca em melhorar",
    "reclamacao"
  ],
  [
    "conta uma piada",
    "humor_jogo"
  ],
  [
    "vamos jogar forca",
    "humor_jogo"
  ],
  [
    "jogar jogo da velha",
    "humor_jogo"
  ],
  [
    "quero jogar quiz",
    "humor_jogo"
  ],
  [
    "me manda uma charada",
    "humor_jogo"
  ],
  [
    "me faz rir",
    "humor_jogo"
  ],
  [
    "gera uma senha forte",
    "utilidades"
  ],
  [
    "manda um cpf aleatorio de teste",
    "utilidades"
  ],
  [
    "joga um dado d20",
    "utilidades"
  ],
  [
    "cara ou coroa",
    "utilidades"
  ],
  [
    "quanto e 15 por cento de 200",
    "utilidades"
  ],
  [
    "converter 10 km para metros",
    "utilidades"
  ],
  [
    "como esta o clima hoje",
    "utilidades"
  ],
  [
    "previsao do tempo em sao paulo",
    "utilidades"
  ],
  [
    "traduz isso para portugues",
    "traducao_texto"
  ],
  [
    "como se diz obrigado em japones",
    "traducao_texto"
  ],
  [
    "o que significa efemero",
    "traducao_texto"
  ],
  [
    "sinonimo de feliz",
    "traducao_texto"
  ],
  [
    "revisa esse texto de portugues",
    "traducao_texto"
  ],
  [
    "separe as silabas de computador",
    "traducao_texto"
  ],
  [
    "me recomenda filmes de acao",
    "recomendacao"
  ],
  [
    "indica animes bons",
    "recomendacao"
  ],
  [
    "recomenda musicas de sertanejo",
    "recomendacao"
  ],
  [
    "quais series boas para assistir",
    "recomendacao"
  ],
  [
    "qual e meu nome",
    "memoria_eu"
  ],
  [
    "o que voce lembra de mim",
    "memoria_eu"
  ],
  [
    "do que nos falamos desde o inicio",
    "memoria_eu"
  ],
  [
    "eu gosto de programacao",
    "memoria_eu"
  ],
  [
    "lembra do comeco da conversa",
    "memoria_eu"
  ],
  [
    "muito obrigado pela ajuda",
    "conversa_geral"
  ],
  [
    "tchau ate mais",
    "conversa_geral"
  ],
  [
    "eu so te respondi",
    "conversa_geral"
  ],
  [
    "so segue a conversa",
    "conversa_geral"
  ],
  [
    "nao quero jogar agora",
    "conversa_geral"
  ],
  [
    "me conta uma curiosidade",
    "conversa_geral"
  ],
  [
    "entre essas duas qual e a melhor",
    "conversa_geral"
  ],
  [
    "pode parar o timer",
    "conversa_geral"
  ],
  [
    "ola bach tudo bem",
    "saudacao"
  ],
  [
    "ola tudo certo",
    "saudacao"
  ],
  [
    "bom dia bach tudo bem",
    "saudacao"
  ],
  [
    "boa tarde bach",
    "saudacao"
  ],
  [
    "boa noite como vai",
    "saudacao"
  ],
  [
    "e ai bach",
    "saudacao"
  ],
  [
    "salve bach",
    "saudacao"
  ],
  [
    "opa tudo bem",
    "saudacao"
  ],
  [
    "oi como voce esta",
    "saudacao"
  ],
  [
    "fala bach",
    "saudacao"
  ],
  [
    "oi de novo",
    "saudacao"
  ],
  [
    "bom dia tudo tranquilo",
    "saudacao"
  ],
  [
    "o que voce consegue fazer",
    "habilidades"
  ],
  [
    "quais assuntos voce domina",
    "habilidades"
  ],
  [
    "quais ferramentas voce tem",
    "habilidades"
  ],
  [
    "como voce pode me ajudar",
    "habilidades"
  ],
  [
    "quais tarefas consegue executar",
    "habilidades"
  ],
  [
    "voce consegue programar",
    "habilidades"
  ],
  [
    "voce sabe criar jogos",
    "habilidades"
  ],
  [
    "quero conhecer suas capacidades",
    "habilidades"
  ],
  [
    "me explique suas funcoes",
    "habilidades"
  ],
  [
    "no que voce pode ajudar",
    "habilidades"
  ],
  [
    "quais recursos estao disponiveis",
    "habilidades"
  ],
  [
    "voce consegue analisar arquivos",
    "habilidades"
  ],
  [
    "pesquise a origem da internet",
    "pesquisa"
  ],
  [
    "busque fontes sobre energia solar",
    "pesquisa"
  ],
  [
    "quais foram as descobertas recentes em astronomia",
    "pesquisa"
  ],
  [
    "procure informacoes sobre a historia do brasil",
    "pesquisa"
  ],
  [
    "quero fontes sobre mudancas climaticas",
    "pesquisa"
  ],
  [
    "investigue como funciona a energia eolica",
    "pesquisa"
  ],
  [
    "pesquise a vida de albert einstein",
    "pesquisa"
  ],
  [
    "encontre dados sobre a populacao mundial",
    "pesquisa"
  ],
  [
    "quais estudos existem sobre inteligencia artificial",
    "pesquisa"
  ],
  [
    "busque noticias recentes sobre tecnologia",
    "pesquisa"
  ],
  [
    "me traga informacoes sobre telescopios espaciais",
    "pesquisa"
  ],
  [
    "pesquise como funciona a fotossintese",
    "pesquisa"
  ],
  [
    "faz um site de portfolio",
    "criar_app"
  ],
  [
    "desenvolva um app de lista de tarefas",
    "criar_app"
  ],
  [
    "crie um jogo de plataforma",
    "criar_app"
  ],
  [
    "monte um aplicativo de clima",
    "criar_app"
  ],
  [
    "crie um sistema de cadastro",
    "criar_app"
  ],
  [
    "quero um app para organizar estudos",
    "criar_app"
  ],
  [
    "gere um painel financeiro",
    "criar_app"
  ],
  [
    "faca uma pagina de login",
    "criar_app"
  ],
  [
    "construa um jogo da memoria",
    "criar_app"
  ],
  [
    "crie um aplicativo de receitas",
    "criar_app"
  ],
  [
    "monte uma agenda digital com lembretes",
    "criar_app"
  ],
  [
    "desenvolva um jogo de cartas simples",
    "criar_app"
  ],
  [
    "me ajuda a corrigir erro no javascript",
    "termux_dev"
  ],
  [
    "como configurar git no termux",
    "termux_dev"
  ],
  [
    "escreva uma funcao em python",
    "termux_dev"
  ],
  [
    "como instalar node no termux",
    "termux_dev"
  ],
  [
    "explique como depurar uma funcao python",
    "termux_dev"
  ],
  [
    "como criar ambiente virtual python",
    "termux_dev"
  ],
  [
    "corrige esse comando bash",
    "termux_dev"
  ],
  [
    "me ensina a usar git pelo terminal",
    "termux_dev"
  ],
  [
    "como instalar bibliotecas no python",
    "termux_dev"
  ],
  [
    "gere um script para renomear arquivos",
    "termux_dev"
  ],
  [
    "explique como funciona uma api rest",
    "termux_dev"
  ],
  [
    "como resolver erro de sintaxe em javascript",
    "termux_dev"
  ],
  [
    "essa resposta esta incorreta",
    "reclamacao"
  ],
  [
    "nao foi isso que perguntei",
    "reclamacao"
  ],
  [
    "voce entendeu errado",
    "reclamacao"
  ],
  [
    "isso nao resolve meu problema",
    "reclamacao"
  ],
  [
    "corrija sua resposta",
    "reclamacao"
  ],
  [
    "sua resposta ficou confusa",
    "reclamacao"
  ],
  [
    "faltou informacao na explicacao",
    "reclamacao"
  ],
  [
    "voce inventou essa informacao",
    "reclamacao"
  ],
  [
    "pare de repetir a mesma coisa",
    "reclamacao"
  ],
  [
    "nao e assim que funciona",
    "reclamacao"
  ],
  [
    "sua explicacao tem erro",
    "reclamacao"
  ],
  [
    "voce respondeu outra coisa",
    "reclamacao"
  ],
  [
    "conta outra piada",
    "humor_jogo"
  ],
  [
    "vamos jogar adivinhacao",
    "humor_jogo"
  ],
  [
    "me desafia com um quiz",
    "humor_jogo"
  ],
  [
    "inicia uma partida de forca",
    "humor_jogo"
  ],
  [
    "vamos jogar pedra papel tesoura",
    "humor_jogo"
  ],
  [
    "me manda uma charada dificil",
    "humor_jogo"
  ],
  [
    "joga jogo da velha comigo",
    "humor_jogo"
  ],
  [
    "me proponha um enigma",
    "humor_jogo"
  ],
  [
    "vamos brincar de perguntas",
    "humor_jogo"
  ],
  [
    "crie um desafio divertido",
    "humor_jogo"
  ],
  [
    "quero jogar um quiz de cinema",
    "humor_jogo"
  ],
  [
    "vamos jogar alguma coisa",
    "humor_jogo"
  ],
  [
    "quanto e 25 por cento de 80",
    "utilidades"
  ],
  [
    "converta 5 milhas em quilometros",
    "utilidades"
  ],
  [
    "calcule 18 vezes 24",
    "utilidades"
  ],
  [
    "sorteie um numero entre 1 e 50",
    "utilidades"
  ],
  [
    "gere uma senha aleatoria",
    "utilidades"
  ],
  [
    "que dia da semana foi 1 janeiro 2020",
    "utilidades"
  ],
  [
    "converta 2 horas em minutos",
    "utilidades"
  ],
  [
    "transforme 72 fahrenheit em celsius",
    "utilidades"
  ],
  [
    "quanto da 17 por cento de 350",
    "utilidades"
  ],
  [
    "converta 90 minutos para horas",
    "utilidades"
  ],
  [
    "calcule a media de 7 8 e 9",
    "utilidades"
  ],
  [
    "quantos segundos existem em 3 horas",
    "utilidades"
  ],
  [
    "traduza esta frase para ingles",
    "traducao_texto"
  ],
  [
    "corrija a ortografia deste texto",
    "traducao_texto"
  ],
  [
    "reescreva esta mensagem de forma formal",
    "traducao_texto"
  ],
  [
    "como fica esta frase em espanhol",
    "traducao_texto"
  ],
  [
    "revise a pontuacao deste paragrafo",
    "traducao_texto"
  ],
  [
    "traduza este documento para portugues",
    "traducao_texto"
  ],
  [
    "corrija a gramatica desta mensagem",
    "traducao_texto"
  ],
  [
    "transforme este texto em linguagem simples",
    "traducao_texto"
  ],
  [
    "qual e a traducao desta palavra para frances",
    "traducao_texto"
  ],
  [
    "resuma este paragrafo em poucas palavras",
    "traducao_texto"
  ],
  [
    "melhore a clareza deste texto",
    "traducao_texto"
  ],
  [
    "ajuste a concordancia desta frase",
    "traducao_texto"
  ],
  [
    "me indica um filme de ficcao cientifica",
    "recomendacao"
  ],
  [
    "recomende uma serie curta",
    "recomendacao"
  ],
  [
    "quais livros de aventura voce sugere",
    "recomendacao"
  ],
  [
    "sugira animes para iniciantes",
    "recomendacao"
  ],
  [
    "indique bandas de rock alternativo",
    "recomendacao"
  ],
  [
    "qual jogo de estrategia voce recomenda",
    "recomendacao"
  ],
  [
    "me de sugestoes de documentarios",
    "recomendacao"
  ],
  [
    "recomenda um podcast sobre ciencia",
    "recomendacao"
  ],
  [
    "quais filmes de comedia valem a pena",
    "recomendacao"
  ],
  [
    "indique um livro de ficcao historica",
    "recomendacao"
  ],
  [
    "quero sugestoes de jogos de estrategia",
    "recomendacao"
  ],
  [
    "sugira filmes para assistir em familia",
    "recomendacao"
  ],
  [
    "lembre que gosto de programacao",
    "memoria_eu"
  ],
  [
    "quero que voce guarde minha preferencia",
    "memoria_eu"
  ],
  [
    "qual projeto estamos desenvolvendo",
    "memoria_eu"
  ],
  [
    "o que te contei sobre minhas preferencias",
    "memoria_eu"
  ],
  [
    "guarde que prefiro respostas detalhadas",
    "memoria_eu"
  ],
  [
    "voce lembra da conversa anterior",
    "memoria_eu"
  ],
  [
    "me recorde o que eu falei sobre o projeto",
    "memoria_eu"
  ],
  [
    "qual assunto discutimos antes",
    "memoria_eu"
  ],
  [
    "lembre que estou criando um aplicativo",
    "memoria_eu"
  ],
  [
    "o que pedi para voce guardar",
    "memoria_eu"
  ],
  [
    "lembra qual projeto estamos melhorando",
    "memoria_eu"
  ],
  [
    "o que voce sabe sobre minhas preferencias",
    "memoria_eu"
  ],
  [
    "obrigado bach",
    "conversa_geral"
  ],
  [
    "entendi continue",
    "conversa_geral"
  ],
  [
    "certo faz sentido",
    "conversa_geral"
  ],
  [
    "legal gostei",
    "conversa_geral"
  ],
  [
    "vamos continuar o projeto",
    "conversa_geral"
  ],
  [
    "beleza pode seguir",
    "conversa_geral"
  ],
  [
    "tudo bem obrigado",
    "conversa_geral"
  ],
  [
    "concordo com voce",
    "conversa_geral"
  ],
  [
    "estou aqui",
    "conversa_geral"
  ],
  [
    "podemos continuar de onde paramos",
    "conversa_geral"
  ],
  [
    "sim pode fazer isso",
    "conversa_geral"
  ],
  [
    "perfeito era isso mesmo",
    "conversa_geral"
  ],
["boa tarde bach como estao as coisas","saudacao"],
["saudacoes bach voltei","saudacao"],
["como vai sua tarde","saudacao"],
["e ai tudo na paz","saudacao"],
["ola estou de volta","saudacao"],
["boa noite tudo em ordem","saudacao"],
["quero saber quais atividades voce faz","habilidades"],
["quais tipos de projeto consegue construir","habilidades"],
["me explique no que voce e boa","habilidades"],
["voce pode pesquisar e programar","habilidades"],
["quais linguagens voce consegue explicar","habilidades"],
["como voce ajuda nos estudos","habilidades"],
["encontre fontes oficiais sobre o sistema solar","pesquisa"],
["pesquise a evolucao dos computadores pessoais","pesquisa"],
["quero um levantamento sobre biomas brasileiros","pesquisa"],
["investigue a historia da exploracao espacial","pesquisa"],
["traga referencias sobre tratamento de agua","pesquisa"],
["pesquise os impactos da poluicao atmosferica","pesquisa"],
["crie um app para controlar despesas de casa","criar_app"],
["desenvolva um jogo de perguntas e respostas","criar_app"],
["monte um painel para acompanhar habitos","criar_app"],
["faca um site para divulgar um pequeno negocio","criar_app"],
["crie um app de controle de livros emprestados","criar_app"],
["desenvolva uma agenda para compromissos","criar_app"],
["como atualizar pacotes do termux","termux_dev"],
["me mostre um exemplo de script python que leia csv","termux_dev"],
["como publicar um site estatico pelo git","termux_dev"],
["ensine a usar chmod em um arquivo","termux_dev"],
["como criar um projeto node com npm","termux_dev"],
["ajude a diagnosticar um erro de importacao js","termux_dev"],
["essa resposta nao corresponde ao que pedi","reclamacao"],
["faltou considerar uma informacao importante","reclamacao"],
["isso esta diferente do que eu solicitei","reclamacao"],
["voce misturou os assuntos","reclamacao"],
["o exemplo apresentado esta errado","reclamacao"],
["responda novamente com a informacao correta","reclamacao"],
["vamos fazer um jogo de memoria","humor_jogo"],
["crie uma pergunta de trivia","humor_jogo"],
["me desafie em um jogo de logica","humor_jogo"],
["quero uma rodada de perguntas e respostas","humor_jogo"],
["vamos brincar de adivinhar o objeto","humor_jogo"],
["conte uma piada sobre programadores","humor_jogo"],
["calcule o desconto de 12 por cento em 250","utilidades"],
["converta 4500 gramas em quilogramas","utilidades"],
["quantos dias ha entre duas datas","utilidades"],
["quanto e 7 elevado a 3","utilidades"],
["converta 150 segundos em minutos","utilidades"],
["gere um numero aleatorio entre 20 e 90","utilidades"],
["traduza este email para espanhol","traducao_texto"],
["deixe este paragrafo mais objetivo","traducao_texto"],
["corrija os erros de concordancia no texto","traducao_texto"],
["passe esta frase para o idioma italiano","traducao_texto"],
["reescreva o texto com tom amigavel","traducao_texto"],
["troque as palavras repetidas por sinonimos","traducao_texto"],
["me recomende um livro de divulgacao cientifica","recomendacao"],
["quais filmes de aventura voce sugere","recomendacao"],
["indique jogos para jogar em dupla","recomendacao"],
["me sugira series de suspense","recomendacao"],
["quero recomendacoes de canais educativos","recomendacao"],
["qual documentario sobre natureza voce indica","recomendacao"],
["guarde que prefiro exemplos praticos","memoria_eu"],
["lembra qual linguagem estamos usando no projeto","memoria_eu"],
["o que combinamos para a proxima etapa","memoria_eu"],
["quais tarefas eu pedi para priorizar","memoria_eu"],
["recorde as decisoes que tomamos hoje","memoria_eu"],
["salve que estou estudando desenvolvimento web","memoria_eu"],
["entendido vamos fazer assim","conversa_geral"],
["pode prosseguir com a proxima parte","conversa_geral"],
["isso esclareceu minha duvida","conversa_geral"],
["sim ficou claro para mim","conversa_geral"],
["obrigado pela explicacao detalhada","conversa_geral"],
["estou acompanhando pode continuar","conversa_geral"],
  [
    "recomende um livro introdutorio sobre astronomia",
    "recomendacao"
  ],
  [
    "sugira tres filmes leves para assistir em familia",
    "recomendacao"
  ],
  [
    "quais jogos cooperativos funcionam bem em celular",
    "recomendacao"
  ],
  [
    "indique podcasts para aprender programacao do zero",
    "recomendacao"
  ],
  [
    "quero series curtas de ficcao cientifica",
    "recomendacao"
  ],
  [
    "sugira canais de matematica com explicacoes visuais",
    "recomendacao"
  ],
  [
    "recomende ferramentas gratuitas para organizar tarefas",
    "recomendacao"
  ],
  [
    "qual livro combina com quem gosta de historia antiga",
    "recomendacao"
  ],
  [
    "me indique documentarios sobre oceanos",
    "recomendacao"
  ],
  [
    "sugira atividades para um dia chuvoso em casa",
    "recomendacao"
  ],
  [
    "quais aplicativos ajudam a praticar idiomas",
    "recomendacao"
  ],
  [
    "recomende jogos de estrategia para iniciantes",
    "recomendacao"
  ],
  [
    "indique musicas tranquilas para estudar sem letra",
    "recomendacao"
  ],
  [
    "quero filmes de misterio sem cenas muito violentas",
    "recomendacao"
  ],
  [
    "sugira cursos gratuitos de desenvolvimento web",
    "recomendacao"
  ],
  [
    "traduza esta mensagem do portugues para ingles mantendo o tom formal",
    "traducao_texto"
  ],
  [
    "passe este paragrafo do ingles para portugues natural",
    "traducao_texto"
  ],
  [
    "como fica esta frase em frances sem traducao literal",
    "traducao_texto"
  ],
  [
    "traduza o manual tecnico para espanhol preservando os termos",
    "traducao_texto"
  ],
  [
    "identifique o idioma deste trecho e traduza para portugues",
    "traducao_texto"
  ],
  [
    "mantenha os nomes proprios e traduza o restante para alemao",
    "traducao_texto"
  ],
  [
    "reescreva esta traducao para soar natural em portugues brasileiro",
    "traducao_texto"
  ],
  [
    "traduza a legenda para ingles mantendo as quebras de linha",
    "traducao_texto"
  ],
  [
    "explique a diferenca entre traducao literal e adaptada",
    "traducao_texto"
  ],
  [
    "corrija a pontuacao e a concordancia sem mudar o sentido",
    "traducao_texto"
  ],
  [
    "traduza esta frase informal para japones com contexto",
    "traducao_texto"
  ],
  [
    "converta este texto de espanhol para portugues mantendo o humor",
    "traducao_texto"
  ],
  [
    "revise a traducao e aponte termos ambiguos",
    "traducao_texto"
  ],
  [
    "guarde que prefiro respostas com exemplos curtos",
    "memoria_eu"
  ],
  [
    "lembre que nosso projeto principal se chama BACH AI",
    "memoria_eu"
  ],
  [
    "qual foi a ultima decisao que tomamos sobre o projeto",
    "memoria_eu"
  ],
  [
    "recupere os requisitos que defini para a proxima versao",
    "memoria_eu"
  ],
  [
    "o que pedi para voce nao alterar no repositorio",
    "memoria_eu"
  ],
  [
    "lembra qual branch estamos usando para desenvolver",
    "memoria_eu"
  ],
  [
    "registre que quero validar antes de publicar atualizacoes",
    "memoria_eu"
  ],
  [
    "quais preferencias de resposta eu ja informei",
    "memoria_eu"
  ],
  [
    "retome o plano que montamos na conversa anterior",
    "memoria_eu"
  ],
  [
    "qual foi o problema que encontramos nos testes",
    "memoria_eu"
  ],
  [
    "esqueci onde paramos no desenvolvimento pode resumir",
    "memoria_eu"
  ],
  [
    "lembre a ordem das etapas que combinamos",
    "memoria_eu"
  ],
  [
    "vamos continuar de onde paramos ontem",
    "conversa_geral"
  ],
  [
    "certo entendi a diferenca agora",
    "conversa_geral"
  ],
  [
    "pode explicar isso de outro jeito mais simples",
    "conversa_geral"
  ],
  [
    "nao precisa fazer mais nada por enquanto",
    "conversa_geral"
  ],
  [
    "vou testar aqui e depois te conto o resultado",
    "conversa_geral"
  ],
  [
    "essa ideia parece boa vamos seguir",
    "conversa_geral"
  ],
  [
    "tenho outra duvida sobre o mesmo assunto",
    "conversa_geral"
  ],
  [
    "obrigado agora ficou mais facil entender",
    "conversa_geral"
  ],
  [
    "vamos por partes para nao confundir",
    "conversa_geral"
  ],
  [
    "pode continuar estou acompanhando",
    "conversa_geral"
  ]
];

function dadoSensivel(texto) {
  const s=String(texto||"");
  return /(?:gh[pousr]_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,})/i.test(s)
    || /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(s)
    || /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/.test(s)
    || /\b\d{10,11}\b/.test(s)
    || /\bmeu nome (?:e|é)\s+[a-zà-ÿ]+/i.test(s);
}

const labelsPorTexto = new Map();
for (const item of BASE_BRUTA) {
  if (!Array.isArray(item) || item.length !== 2) continue;
  const key = norm(item[0]);
  if (!key) continue;
  const labels = labelsPorTexto.get(key) || new Set();
  labels.add(item[1]);
  labelsPorTexto.set(key, labels);
}
const conflitos = new Set([...labelsPorTexto].filter(([,labels]) => labels.size > 1).map(([key]) => key));
const vistos = new Set();
export const BASE_TREINO = BASE_BRUTA.filter(item => {
  if (!Array.isArray(item) || item.length !== 2) return false;
  const texto = String(item[0] || "").trim();
  const label = String(item[1] || "").trim();
  const chave = norm(texto);
  if (texto.length < 3 || texto.length > 280 || !chave || !INTENCOES.includes(label) || dadoSensivel(texto) || conflitos.has(chave)) return false;
  if (/(?:gh[pousr]_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,})/i.test(texto)) return false;
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(texto)) return false;
  const id = label + "|" + chave;
  if (vistos.has(id)) return false;
  vistos.add(id);
  return true;
});

export const CONTAGEM_POR_INTENCAO = Object.freeze(
  BASE_TREINO.reduce((acc, [, label]) => {
    acc[label] = (acc[label] || 0) + 1;
    return acc;
  }, {})
);
