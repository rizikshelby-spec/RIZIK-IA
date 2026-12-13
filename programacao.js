/* BACH AI 7.9 - PROGRAMAÇÃO + HUMOR + FALLBACK NATURAL E CONTEXTUAL
 * - Não sequestra perguntas sobre a IA ("vc e oq?"), perguntas com "?" nem reações curtas para o último tópico.
 * - Orienta corretamente quando o usuário pede "arrume" / "se arrume" no chat.
 */

const norm = t => String(t || "").toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/\b(vc|vce)\b/g, "voce")
  .replace(/\b(oq|oqe|oque)\b/g, "o que")
  .replace(/\bjkk+\b/g, "kkk")
  .replace(/\b(entendii+|tendii+)\b/g, "entendi")
  .replace(/[^a-z0-9+# ]+/g, " ")
  .replace(/\s+/g, " ")
  .trim();
const pick = a => a[Math.floor(Math.random() * a.length)];

const TOPICOS = [
  { amb: true, k: ["variavel", "variaveis", "const", "let"], t: "📦 Variável é um nome associado a um valor na memória.\n\nJavaScript:\nlet idade = 20;\nconst nome = \"Ana\";\n\nPython:\nidade = 20\nnome = \"Ana\"\n\nPrefira `const` quando a referência não vai mudar." },
  { amb: true, k: ["funcao", "funcoes", "function", "def"], t: "⚙️ Função é um bloco reutilizável que recebe entradas e devolve um resultado.\n\nJavaScript:\nfunction soma(a, b) {\n  return a + b;\n}\n\nPython:\ndef soma(a, b):\n    return a + b" },
  { amb: true, k: ["loop", "loops", "laco", "repeticao", "for", "while"], t: "🔁 Loop repete um bloco enquanto uma condição valer.\n\nJavaScript:\nfor (let i = 0; i < 5; i++) {\n  console.log(i);\n}\n\nPython:\nfor i in range(5):\n    print(i)" },
  { amb: true, k: ["condicional", "condicionais", "if", "else", "se senao"], t: "🔀 Condicional escolhe o fluxo conforme uma condição verdadeira ou falsa.\n\nJavaScript:\nif (idade >= 18) {\n  console.log(\"Maior\");\n} else {\n  console.log(\"Menor\");\n}" },
  { amb: true, k: ["array", "arrays", "lista", "listas", "vetor"], t: "📋 Array (ou lista) organiza vários valores em sequência.\n\nJavaScript:\nconst frutas = [\"maçã\", \"uva\"];\nfrutas.push(\"pera\");\n\nPython:\nfrutas = [\"maçã\", \"uva\"]\nfrutas.append(\"pera\")" },
  { amb: true, k: ["objeto", "objetos", "dicionario", "dict", "json"], t: "🗂️ Objeto (JS) ou dicionário (Python) guarda pares chave → valor.\n\nJavaScript:\nconst pessoa = { nome: \"Ana\", idade: 20 };\nJSON.stringify(pessoa);" },
  { amb: true, k: ["classe", "classes", "orientacao a objetos", "poo", "oop"], t: "🏗️ Classe define um molde de dados e comportamentos.\n\nclass Pessoa {\n  constructor(nome) { this.nome = nome; }\n  falar() { return \"Oi, sou \" + this.nome; }\n}" },
  { amb: false, k: ["javascript", "js"], t: "🟨 JavaScript é a linguagem nativa dos navegadores (e roda no servidor com Node.js). Dominar funções, arrays, DOM e `async/await` resolve a maior parte dos projetos web." },
  { amb: false, k: ["python"], t: "🐍 Python prioriza legibilidade e é muito forte em automação, ciência de dados e IA:\n\nnome = input(\"Seu nome: \")\nprint(f\"Olá, {nome}\")" },
  { amb: false, k: ["html"], t: "🧱 HTML estrutura o conteúdo da página (títulos, parágrafos, botões e formulários), enquanto CSS cuida do visual e JS da interatividade." },
  { amb: true, k: ["css", "estilo", "estilizar"], t: "🎨 CSS controla cores, tipografia, espaçamento e responsividade (Flexbox e Grid)." },
  { amb: false, k: ["api", "apis", "fetch", "requisicao"], t: "🌐 API é a ponte de dados entre cliente e servidor. Em JS, `fetch()` busca ou envia JSON de forma assíncrona com `try/catch`." },
  { amb: false, k: ["git", "github", "commit"], t: "🌿 Git versiona alterações do código; GitHub hospeda o repositório remoto e publica sites estáticos com GitHub Pages." },
  { amb: false, k: ["sql", "banco de dados", "database", "mysql"], t: "🗄️ SQL conversa com tabelas relacionais com comandos como `SELECT`, `INSERT`, `UPDATE` e `JOIN`." },
  { amb: false, k: ["recursao", "recursiva"], t: "🪞 Recursão é uma função que chama a si mesma até atingir um caso base de parada." },
  { amb: false, k: ["algoritmo", "algoritmos", "logica de programacao"], t: "🧩 Algoritmo é uma sequência clara e finita de passos para transformar uma entrada em saída esperada." },
  { amb: true, k: ["bug", "bugs", "erro no codigo", "debug", "depurar", "nao funciona"], t: "🐛 Para isolar um bug rápido:\n1. Leia o erro exato e a linha.\n2. Reduza o caso ao menor trecho que ainda falha.\n3. Confira valores intermediários antes da falha.\n\nSe quiser, cole o trecho aqui que eu reviso." },
  { amb: false, k: ["criar uma ia", "criar ia", "fazer uma ia", "construir uma ia", "criar inteligencia artificial", "criar um chatbot", "criar chatbot"], t: "🤖 Uma assistente como a BACH junta cinco camadas: memória contínua, interpretação de intenção, execução segura de ferramentas, recuperação em arquivos (RAG) e busca na web quando falta fato atualizado." },
  { amb: false, k: ["aprender a programar", "como programar", "comecar a programar", "aprender programacao", "o que e programacao"], t: "💻 Comece pela lógica (variáveis, condições, loops e funções), pratique criando ferramentas pequenas do dia a dia e leia erros sem pressa." }
];

function responder(texto) {
  const raw = String(texto || "").trim();
  const t = " " + norm(raw) + " ";
  const palavras = t.trim().split(/\s+/).filter(Boolean);

  const ehPerguntaOuPedido = /\?$/.test(raw) ||
    /\b(o que e|oque e|como funciona|como usar|como fazer|explica|explique|exemplo|aprender|comecar|sintaxe|pra que serve|para que serve|ensina|ajuda)\b/.test(t) ||
    palavras.length <= 2;
  if (!ehPerguntaOuPedido) return null;

  const temCtxProg = /\b(programacao|programar|codigo|codigos|codar|javascript|js|python|html|css|sql|node|react|em js|em python|exemplo de|sintaxe|o que e funcao|o que e variavel|o que e loop|o que e array|o que e objeto|o que e classe)\b/.test(t);
  let melhor = null, pontos = 0;
  for (const tp of TOPICOS) {
    if (tp.amb && !temCtxProg) continue;
    let p = 0;
    for (const k of tp.k) if (t.includes(" " + k + " ")) p += k.length > 3 ? 2 : 1;
    if (p > pontos) { pontos = p; melhor = tp; }
  }
  return melhor ? melhor.t : null;
}

const PIADAS = [
  { c: "dev", t: "Por que o programador confunde Halloween com Natal?\n\nPorque 31 OCT = 25 DEC." },
  { c: "dev", t: "— Seu código tem comentários?\n— Tem: “não mexe aqui”, “não sei por que funciona” e “TODO: arrumar (2019)”." },
  { c: "dev", t: "Existem 10 tipos de pessoas no mundo: as que entendem binário e as que não." },
  { c: "dev", t: "O que o HTML disse ao CSS?\n\nSem você eu seria só texto." },
  { c: "geral", t: "O que o zero disse para o oito?\n\nBonito cinto!" },
  { c: "geral", t: "Por que o livro de matemática ficou triste?\n\nPorque tinha muitos problemas." },
  { c: "geral", t: "O que o tomate foi fazer no banco?\n\nTirar extrato." },
  { c: "geral", t: "Qual é o cúmulo da paciência?\n\nSentar na beira da estrada e esperar o tempo passar." }
];
let saco = [], jaContou = false;
let ruidosSeguidos = 0;
let letrasRecentes = [];

const embaralhar = a => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function proximaPiada(cat) {
  const todas = () => embaralhar(PIADAS.map((_, i) => i));
  if (!saco.length) saco = todas();
  let idx = saco.findIndex(i => !cat || PIADAS[i].c === cat);
  if (idx < 0) { saco = todas(); idx = saco.findIndex(i => !cat || PIADAS[i].c === cat); }
  return PIADAS[saco.splice(idx, 1)[0]].t;
}

function humor(texto) {
  const t = norm(texto);

  if (/(piada|me faz rir|me faca rir|algo engracado|conta uma graca|me anima|me alegra)/.test(t) ||
      (jaContou && /^(outra|mais uma|outra piada|mais uma piada|manda outra|de novo|outra melhor|outra ai|mais|quero outra|outra por favor)$/.test(t))) {
    const cat = /(programa|dev|codigo|computador)/.test(t) ? "dev" : /(tiozao|trocadilho|geral)/.test(t) ? "geral" : null;
    jaContou = true;
    return proximaPiada(cat) + "\n\n(Se quiser outra, peça “outra”.)";
  }

  if (/^(k+a+k+a+|k+s+k+s+|s+k+s+k+|j+k+|k{3,}|haha+|rs+|rsrs+|hehe+)$/.test(t.replace(/\s+/g, ""))) {
    return pick(["Haha, boa! Manda a próxima.", "Ri aqui também. Pode continuar."]);
  }
  if (/(voce e engracada|voce e legal|voce e inteligente|gostei de voce)/.test(t)) {
    return "Obrigada! Gosto quando a conversa flui bem assim.";
  }
  return null;
}

const CURTAS_VALIDAS = new Set((
  "ai ui ei oi ok ue au eu tu vc vcs pq oq oqe qm hj td nd mt mto tb tbm tmb ta to ne ja so fe pe ar hi " +
  "app bug pix cep cpf imc bts sol lua ceu mar rio som luz cor dia dor paz bom mal bem ovo rei lei ser ter ver dar " +
  "ir vir por com sem sob ate mas nem ou se que quem como onde ali ca la va me te nos vos meu minha seu sua " +
  "oxe uai opa eai eita vish vixi aff mds pqp crlh vsf kct obg obgd obgda vlw vlws blz blza tmj flw sla rlx vdd ctz dnv " +
  "web bot dev top gif pdf zip sql css php xml txt ram cpu ssd rgb pi dna pib api git js py ts html json " +
  "sim nao ss nn qro qria fz fzr cmg ctg dms pfv pfvr suav tlg tlgd nois gnt vamo bora " +
  "tal tao dor flor pao cha sal mel gol voo mae pai tio tia avo irma irmao " +
  "rua lar bar par cor voz vez mes ano hora hoje ontem agora tudo nada algo cada todo outro mesmo " +
  "ela ele nos voce mim ti si lhe um uma uns umas dois tres dez cem mil onu gta " +
  "frio calor fome sede sono medo odio amor raiva triste feliz calma sair arrume arruma confia"
).split(" "));

const CLUSTERS_INI = new Set("bl br ch cl cr dr fl fr gl gr gu kn ph pl pr ps qu sh sk sl sm sn sp st sw th tr vr wh".split(" "));
const EN_OR_TECH = new Set("ok okay web wifi show rock punk funk byte link bike kiwi play xbox kpop wiki sony copy type sync york work word week wait want what when will with keep kind king know look make take like book good time year way why who how you yes hey bye new now day boy toy key sky try dry fly cry gym spy".split(" "));

function tokenRuido(w, hasWeirdPunct = false) {
  if (!w) return true;
  if (hasWeirdPunct && w.length <= 2) return true;
  if (CURTAS_VALIDAS.has(w)) return false;
  if (/^\d+$/.test(w) || w.length <= 2) return true;
  if (!/[aeiou]/.test(w)) return true;
  if (/\d/.test(w) && /[a-z]/.test(w) && w.length <= 7) return true;
  if (/[bcdfghjklmnpqrstvwxyz]{3,}/.test(w) && !/(str|scr|spr|ntr|ndr|mbr|mpr|ngr|nch)/.test(w)) return true;
  if (/^[bcdfghjklmnpqrstvwxyz]{2}/.test(w) && !CLUSTERS_INI.has(w.slice(0, 2))) return true;
  if (/[bcdfghjklmnpqrstvwxyz]{2}$/.test(w) && !/(ns|rs|ls|st|nt|nd|rd|ld|rk|ck|ng|sh|th|ch|pt)$/.test(w)) return true;
  if (/[bcdfghjklmnpqrstvwxyz]$/.test(w) && !/[lmnrsxz]$/.test(w) && w.length <= 6) return true;
  if (/[kyw]/.test(w) && w.length <= 6 && !EN_OR_TECH.has(w)) return true;
  if (w.length <= 4 && (/^(?:iu|uo|oiu|aei)/.test(w) || (w.length <= 3 && /[bcdfghjklmnpqrstvwxyz]u$/.test(w)))) return true;
  if (hasWeirdPunct && w.length <= 4) return true;
  return false;
}

function ehTeclaOuNumeroSolto(raw) {
  const s = String(raw || "").trim();
  if (!s) return true;
  const n = norm(s);
  if (!n || /^[\d\s]+$/.test(n)) return true;
  const hasWeirdPunct = /[;[\]~´`\\/=_+*<>{}|]|\.{2,}|^\.|^[.,]|,[a-z]|[a-z],[.,;]?$/i.test(s);
  const toks = n.split(/\s+/).filter(Boolean);
  if (toks.length === 1) return tokenRuido(toks[0], hasWeirdPunct);
  if (toks.length <= 3 && toks.every(tk => tokenRuido(tk, hasWeirdPunct))) return true;
  return false;
}

function escolherInedita(opcoes, ctx = {}) {
  const ultimas = new Set(
    (Array.isArray(ctx?.history) ? ctx.history : [])
      .filter(m => m && m.type !== "user" && m.text)
      .slice(-12)
      .map(m => String(m.text).trim())
  );
  const livre = opcoes.find(o => !ultimas.has(o.trim()));
  return livre || pick(opcoes);
}

function desconhecido(t = "", ctx = {}) {
  const raw = String(t || "").trim();

  if (ehTeclaOuNumeroSolto(raw)) {
    ruidosSeguidos++;
    const letra = raw.replace(/[^a-zA-ZÀ-ÿ0-9]/g, "").toUpperCase() || raw.slice(0, 6);
    if (/^[A-ZÀ-Ÿ0-9]{1,2}$/i.test(letra)) {
      if (!letrasRecentes.includes(letra)) letrasRecentes.push(letra);
      letrasRecentes = letrasRecentes.slice(-6);
    }
    if (ruidosSeguidos <= 2) return `“${letra}”? Se foi digitação sem querer tudo bem — pode mandar o que queria dizer.`;
    if (ruidosSeguidos === 3 && letrasRecentes.length >= 2) {
      return `Percebi várias teclas soltas (${letrasRecentes.join(", ")}...). Está testando o teclado ou quer conversar sobre algo específico?`;
    }
    return escolherInedita([
      "Estou por aqui quando quiser mandar uma pergunta ou assunto real.",
      "Mais caracteres avulsos — quando quiser falar de algum tema, receita, problema ou dúvida, é só escrever."
    ], ctx);
  }

  ruidosSeguidos = 0;
  letrasRecentes = [];
  const n = norm(raw);
  const em = ctx?.session?.emotion || ctx?.mood || "neutro";
  const sit = ctx?.session?.situation?.resumo || "";
  const lastIntent = ctx?.session?.lastBotIntent || "";
  const lastTopic = ctx?.session?.lastTopic || ctx?.ultimoTema || "";
  const lastItems = Array.isArray(ctx?.session?.lastItems) ? ctx.session.lastItems : [];

  if (/^(?:sair|fechar|encerrar|voltar|parar|cancelar)$/.test(n)) {
    return "Tranquilo, saímos desse assunto! Sobre o que você quer falar ou fazer agora?";
  }

  if (/^(?:arrume|arruma|se arrume|se arruma|conserta|se conserta|arrume isso|arruma isso|melhora isso|pode arrumar)$/.test(n)) {
    return "🛠️ Para eu auditar todos os erros e gerar correções automaticamente, use **`/evoluir`** (ou **`/evoluir erros`** para ver o painel completo e **`/reparar`** para varrer memória e storage).";
  }

  if (/^(?:confia|confia ne|pode confiar)$/.test(n)) {
    return "Tô ligada! Pode mandar a próxima pergunta ou tarefa que eu sigo daqui.";
  }

  const mencionaAssistente = /\b(ela|ele|voce|vc|bach)\b/.test(n);
  const criticaDireta = /\b(errou|errando|errado|nao entendeu|nao entende|nao me entende|nao respondeu|nao responde|nao esta respondendo|perdeu o fio|fugiu do assunto|desviou do assunto)\b/.test(n);
  if (mencionaAssistente && criticaDireta) {
    return "Você tem razão — acabei perdendo o fio do diálogo ali. Manda direto o assunto ou pergunta que você quer conversar agora que eu sigo certinho!";
  }

  const saudacaoInicial = /^(?:oi|ola|opa|e ai|bom dia|boa tarde|boa noite)\\b/.test(n);
  const contemPerguntaEspecifica = /\\b(o que|quem|qual|como funciona|onde|quando|porque|por que|quanto|pesquisa|ajuda|explica|ensina)\\b/.test(n);
  if (saudacaoInicial && !contemPerguntaEspecifica) {
    return "Olá! Estou aqui. O que você gostaria de conversar?";
  }

  if (/\b(?:voce|bach)\b/.test(n) && /\b(o que|quem|qual|como|serve)\b/.test(n)) {
    return "Sou a **BACH AI** 🧠 — sua assistente inteligente própria! Posso conversar, pesquisar na web, criar apps (`/app`), revisar códigos (`/revisar`) e me auto-auditar (`/evoluir`).";
  }

  const temSinalEmocionalAtual = /\b(triste|mal|chatead|cansad|exaust|ansios|sozinh|desanimad|dificil|pesado|demitid|mandad|emprego|raiva|odio|problema|desabaf|choro|medo)\b/.test(n);
  if ((em === "triste" || em === "cansado" || em === "ansioso") &&
      (temSinalEmocionalAtual || (raw.split(/\s+/).length >= 4 && !/^(vc|voce|eu|ele|ela|oi|ola)\b/.test(n)))) {
    const gancho = sit ? " considerando o que você contou (" + sit + ")" : "";
    return escolherInedita([
      "Estou acompanhando" + gancho + ". O que mais está pesando para você nisso agora?",
      "Faz sentido sentir isso" + gancho + ". Se quiser organizar o que fazer com calma ou só desabafar, estou aqui."
    ], ctx);
  }

  if (lastIntent === "recomendacao" && lastItems.length) {
    return "Você está falando de algum título da lista anterior (como **" + lastItems[0] + "**) ou quer outra sugestão?";
  }
  if (lastIntent === "culinaria") {
    return "Qual prato ou ingrediente você quer preparar? Me diga o nome da comida (ex.: `receita de strogonoff`) que eu te passo completo.";
  }

  if (ctx?.mood === "frustrado" || /\b(erra\w*|falh\w*|bug\w*|burr\w*|pior\w*|mds|seja certo|respondeu|nao entendeu)\b/.test(n)) {
    return "Desculpa, essa resposta não acertou o que você queria. Me diz em poucas palavras o que você espera agora que eu ajusto!";
  }

  if (/^tudo$/.test(n) && ctx?.ultimoBot) {
    return "Quando parece que tudo está falhando junto, geralmente tem um ponto específico travando o resto. Qual resposta minha ficou pior agora?";
  }

  if (/^(?:eu\s+)?(?:vou|pretendo)\s+(.+)/.test(n)) {
    return escolherInedita([
      "Boa! Quer alguma dica prática, previsão do tempo ou ajuda para organizar isso?",
      "Legal! Se precisar planejar ou pesquisar detalhes sobre isso, é só falar."
    ], ctx);
  }

  if (/^(?:ai|e ai|entao|depois|hoje|ontem|eu|a gente|nois|nos)\b/.test(n) && raw.split(/\s+/).length >= 3) {
    if (/\b(comprei|ganhei|consegui|passei|fui|assisti|joguei|terminei|comecei|fiz|aprendi|encontrei|vi|achei)\b/.test(n)) {
      return escolherInedita([
        "Interessante — e como isso terminou?",
        "Boa! E curtiu o resultado?"
      ], ctx);
    }
    if (/\b(perdi|quebrou|estragou|briguei|briga|falhou|dificil|complicado|puxado|corrido|problema|preocupad|medo|estress|chato|triste|ruim)\b/.test(n)) {
      return "Situação chata mesmo. Me conta o que aconteceu depois disso para eu tentar ajudar de forma prática.";
    }
    return "Entendi — e o que você quer fazer a partir disso agora?";
  }

  const ehAssuntoValido = lastTopic && !/\b(burr|erro|oq|voce|vc|tu)\b/.test(norm(lastTopic));
  if (ehAssuntoValido && !/\?\s*$/.test(raw) && !/\b(voce|vc|tu|bach)\b/.test(n) && raw.split(/\s+/).length <= 4) {
    return "Sobre **" + lastTopic + "**: você quer que eu explique outro ponto, busque na internet ou mude de assunto?";
  }

  if (/\?\s*$/.test(raw)) {
    return "Não peguei bem o contexto dessa pergunta — pode dizer de forma direta o tema ou o que você quer saber?";
  }

  return escolherInedita([
    "Não peguei direito o que você quis dizer com **“" + raw.slice(0, 60) + "”**. Pode explicar em outra frase ou dizer direto o que precisa?",
    "Faltou um pouco de contexto em **“" + raw.slice(0, 60) + "”** — você quer conversar sobre isso, tirar alguma dúvida ou mudar de assunto?"
  ], ctx);
}

export const Prog = { responder, humor, desconhecido, ehTeclaOuNumeroSolto };
