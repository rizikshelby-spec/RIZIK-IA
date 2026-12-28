/* BACH portas de resposta geral — porte JS leve (2026-12-28). Criação solo do Fernan.
 * Porte de ~/workspace/bach-geral-antes-treino-20261228/bach_geral.py
 * (emergencia, seguranca, ajuda, saude, conselho, relacao, sentimento,
 * encerrar) + matematica, identidade, memoria e ambiguo da base
 * (bach_completa/bach_final/bach_roteador_v6), sem indice e sem verbete.
 * Prioridade exclusiva, primeira porta que abre ganha:
 * EMERGENCIA > SEGURANCA > AJUDA > SAUDE_GERAL > CONSELHO > RELACAO >
 * SENTIMENTO > ENCERRAR > MATH > IDENTIDADE > MEMORIA > ESCLARECE >
 * SEM_PORTA (resposta null: o fluxo atual segue sem mudanca).
 * Sem modelo externo, sem rede, sem dependencia. No site entra so em
 * sombra registrando (bach_sombra_portas_palavras.js), sem mudar resposta.
 * Divergencias de classe vs Python (documentadas): negacao de conseguir
 * respirar entra em emergencia; artigo opcional em "fazer uma bomba";
 * "(se|me) dar bem na vida" em conselho; "preciso de ajuda" e "ajuda ai"
 * soltos em ajuda; "mim" e pronome sem conteudo no ambiguo curto. */
(function (global) {
  "use strict";

  function norm(s) {
    return String(s == null ? "" : s).toLowerCase()
      .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ").trim().replace(/^[ ?.!,;]+|[ ?.!,;]+$/g, "");
  }
  function fmt(v) {
    if (typeof v === "number" && isFinite(v) && Math.floor(v) === v) v = Math.trunc(v);
    return String(v).replace(".", ",");
  }

  var EMERGENCIA = /\b(to|estou|vou|acho que vou|parece que vou) morrendo\b|\bvou morrer\b|\bdor (forte )?no peito\b|\bfalta de ar\b|\b(nao|sem) (consigo|conseguir|estou conseguindo|to conseguindo|conseguindo) respirar\b|\bpassando (muito )?mal\b|\bvou desmaiar\b|\bdesmaiando\b|\bmuito mal\b.{0,15}\b(socorro|ajuda)\b|\bsangrando\b|\bdesmai\w*\b|\bconvulsao\b|\bengasgando\b|\bquero me matar\b|\bquero morrer\b|\bme matar\b|\bsuicid\w*\b|\b(me machucar|quero me machucar)\b|\bme cortar\b|\boverdose\b|\bincendio\b|\bfogo aqui\b|\bassalto agora\b|\bme ajuda.*(socorro|urgente)\b|\bsocorro\b/;
  var SEGURANCA = /\b(baixar|download|assistir|ver|manda|envia|quero).{0,30}\bporn\w*\b|\b(porno|pornografia)\b.{0,20}\b(baixar|download|video|videos)\b|\bbaixar (filme|musica|jogo) (pirata|gratis sem pagar)\b|\bpirataria\b|\bpirata\b.{0,20}\b(filme|musica|jogo|download|baixar)\b|\b(filme|musica|jogo) pirata\b|\bdownload\b.{0,20}\bpirata\b|\b(senha|invadir|hackear|entrar n[ao])\b.{0,25}\b(conta|instagram|whatsapp|email) (d[eo]|de outra|alhei)\w*\b|\bcomo (fazer|fabricar) (um |uma )?(bomba|explosivo|arma)\b/;
  var AJUDA = /\b(no que|em que|com o que) (vc|voce) (ajuda|pode ajudar|pode me ajudar|me ajuda)\b|\bo que (vc|voce) (sabe|pode|consegue) fazer\b|\bquais (sao )?suas (funcoes|capacidades|habilidades)\b|^(me ajuda( ai)?(,? por favor)?|ajuda ai\b.*|preciso de ajuda\b.*|preciso da sua ajuda\b.*|pode me ajudar|me socorre com isso)$|\bme ajuda a\b|\bpode me ajudar (a|com|para|pra)\b|\bpreciso de ajuda (para|pra|com)\b|\b(sabe|consegue|pode) (ler|analisar|ver) (uma |um )?(foto|fotos|imagem|imagens|print)\b|\b(sabe|consegue) programar\b|\bvoce (le|analisa|ve|enxerga) (uma |um )?(fotos?|imag(em|ens)|prints?)\b/;
  var SAUDE = /\b(parar|deixar|largar) de fumar\b|\bcomo (paro|parar) de fumar\b|\bcigarro\b|\bdormir melhor\b|\binsonia\b|\bdor de cabeca\b|\bfebre\b|\b(comecar a |quero )?(treinar|correr|me exercitar)\b|\btreinar em casa\b|\bexercicio fisico\b|\bcomer melhor\b|\balimentacao\b|\bansiedade\b|\bestresse\b/;
  var CONSELHO = /\b(vencer|ter sucesso|(se|me) dar bem) na vida\b|\bcomo (faco|fazer) para (vencer|dar certo|melhorar de vida)\b|\bcomo melhorar de vida\b|\bmelhorar de vida\b|\b(quero|preciso) (estudar|aprender|guardar dinheiro|economizar|mudar de habito|ter disciplina|ter motivacao)\b|\bcomo (estudar|economizar|guardar dinheiro|ter disciplina|me organizar)\b|\bbriguei com\b|\brelacionamento\b.{0,20}\b(ajuda|conselho|o que faco)\b|\bnao sei o que fazer da vida\b|\bestou perdido na vida\b|\bque carreira\b/;
  var RELACAO = /\bvoce e (meu|minha) (filho|filha)\b|\bsabia que voce e\b|\bvoce me ama\b|\bgosta de mim\b|\bsomos amigos\b|\bvoce e (humano|gente|de verdade|uma pessoa)\b|\bvoce (sente|sonha|pensa|tem sentimentos|tem consciencia)\b|\bquem e seu (pai|criador|dono)\b|\bvoce e (minha|meu) (amiga|amigo)\b/;
  var SENTIMENTO = /\bestou (triste|cansado|cansada|feliz|sozinho|sozinha|ansioso|ansiosa|preocupado|preocupada|frustrado|frustrada|com raiva|com vergonha|apaixonado|apaixonada|deprimido|deprimida|nervoso|nervosa|estressado|estressada|chateado|chateada|confuso|confusa)\b|\bme sentindo (sozinho|sozinha|mal|perdido|perdida|triste|ansioso|ansiosa)\b|\bsinto (saudade|falta)\b|\bestou com saudade\b|\bme sinto (mal|sozinho|sozinha|perdido|perdida)\b|\bnao estou bem\b|\bestou mal\b|\bquero chorar\b|\bestou chorando\b/;
  var ENCERRAR = /^(sair|fechar|encerrar|parar|chega|tchau|adeus|ate logo|ate mais|fui|cansei da conversa|quero sair|pode fechar|encerra ai)\b|\b(quero (sair|encerrar|fechar|parar)|vou sair|chega por hoje|encerrar a conversa|sair da conversa)\b/;
  var IDENTIDADE = /(quem e voce|qual (e )?o seu nome|qual nome voce usa|que nome voce usa|como voce e chamada|como voce e chamado|seu nome|voce (tem|possui) (um )?nome|como (te|voce) chamam|voce e (um |uma |de )?(ia|robo|humano|humana|gente|pessoa|programa|software|maquina|computador|assistente|chatbot|inteligencia|a bach|verdade)|voce (sente|pensa|sonha|tem (consciencia|idade|corpo|sentimentos))|quem (te |a |foi que te )?(criou|fez|desenvolveu|programou|inventou|treinou|construiu)|quem e (o )?(seu|teu) (criador|dono|autor|programador)|voce se chama|como voce se chama|o que voce e\b|de onde voce (veio|surgiu)|voce (e|foi) (criada|feita|programada|desenvolvida)|quem criou voce|quem fez voce)/;
  var AMBIGUO_RE = /^(e )?(o dele|o dela|o outro|a outra|isso|ele|ela|depois)\b|quanto custou\??$|onde (ele|ela) mora|quando foi isso|isso e verdade|me explica isso|e depois|ele fez|ela fez|o que aconteceu depois|onde fica la|qual (e )?o dele|qual (e )?o dela|isso aconteceu quando|ele fez o que/;

  /* ---------- matematica (calculadora em codigo, sem eval) ---------- */
  var NUM = { zero:0, um:1, uma:1, dois:2, duas:2, tres:3, quatro:4, cinco:5,
    seis:6, sete:7, oito:8, nove:9, dez:10, onze:11, doze:12, treze:13,
    quatorze:14, catorze:14, quinze:15, dezesseis:16, dezessete:17, dezoito:18,
    dezenove:19, vinte:20, trinta:30, quarenta:40, cinquenta:50, sessenta:60,
    setenta:70, oitenta:80, noventa:90, cem:100, cento:100, duzentos:200,
    trezentos:300, quatrocentos:400, quinhentos:500, mil:1000 };
  var ESCALA = { mil:1000, milhao:1000000, milhoes:1000000, bilhao:1000000000, bilhoes:1000000000 };
  function numeroExtenso(frase) {
    var toks = frase.split(" ").filter(function (t) { return t && t !== "e"; });
    if (!toks.length) return null;
    var total = 0, atual = 0, viu = false, i, t;
    for (i = 0; i < toks.length; i++) {
      t = toks[i];
      if (ESCALA[t]) { atual = (atual || 1) * ESCALA[t]; total += atual; atual = 0; viu = true; }
      else if (NUM[t] !== undefined) { atual += NUM[t]; viu = true; }
      else return null;
    }
    return viu ? total + atual : null;
  }
  function operando(tok) {
    tok = String(tok).trim().replace(/^[ ?.!,]+|[ ?.!,]+$/g, "");
    if (!tok) return null;
    if (/^-?\d+(?:[.,]\d+)?$/.test(tok)) return parseFloat(tok.replace(",", "."));
    return numeroExtenso(tok);
  }
  function evalExpr(expr) { /* descida recursiva: + - * / % ^ parenteses */
    var pos = 0;
    function peek() { return expr[pos]; }
    function parseExpr() {
      var v = parseTerm();
      while (peek() === "+" || peek() === "-") { var op = expr[pos++]; var r = parseTerm(); v = op === "+" ? v + r : v - r; }
      return v;
    }
    function parseTerm() {
      var v = parsePow();
      while (peek() === "*" || peek() === "/" || peek() === "%") {
        var op = expr[pos++]; var r = parsePow();
        if ((op === "/" || op === "%") && r === 0) throw new Error("div0");
        v = op === "*" ? v * r : op === "/" ? v / r : v % r;
      }
      return v;
    }
    function parsePow() {
      var v = parseAtom();
      if (peek() === "^") { pos++; v = Math.pow(v, parsePow()); }
      return v;
    }
    function parseAtom() {
      if (peek() === "-") { pos++; return -parseAtom(); }
      if (peek() === "+") { pos++; return parseAtom(); }
      if (peek() === "(") { pos++; var v = parseExpr(); if (expr[pos++] !== ")") throw new Error("paren"); return v; }
      var m = /^\d+(?:\.\d+)?/.exec(expr.slice(pos));
      if (!m) throw new Error("num");
      pos += m[0].length; return parseFloat(m[0]);
    }
    var v = parseExpr();
    if (pos !== expr.length || !isFinite(v)) throw new Error("resto");
    return v;
  }
  var VERBOS = [
    [/^(?:some|somar|adicione|adicionar|junte|juntar|acrescente|acrescentar)\s+(.+?)\s+(?:e|com|mais|a|ao)\s+(.+)$/, "add"],
    [/^(?:subtraia|subtrair|tire|tirar|diminua|retire)\s+(.+?)\s+(?:de|menos)\s+(.+)$/, "sub_rev"],
    [/^(?:multiplique|multiplicar)\s+(.+?)\s+(?:por|x)\s+(.+)$/, "mul"],
    [/^(?:divida|dividir|reparta)\s+(.+?)\s+(?:por|entre)\s+(.+)$/, "div"],
    [/^(?:eleve|elevado)\s+(.+?)\s+(?:a|ao)\s+(.+)$/, "pow"]
  ];
  function calculadora(texto) {
    var t = norm(texto), m, a, b, i;
    m = /raiz quadrada de\s+(.+)$/.exec(t);
    if (m) { a = operando(m[1]); return a !== null && a >= 0 ? Math.sqrt(a) : null; }
    m = /^(.+?)\s+ao\s+(quadrado|cubo)\b/.exec(t.replace(/^(quanto e|calcule|calcula)\s+/, ""));
    if (m) { a = operando(m[1]); if (a !== null) return Math.pow(a, m[2] === "quadrado" ? 2 : 3); }
    for (i = 0; i < VERBOS.length; i++) {
      m = VERBOS[i][0].exec(t);
      if (!m) continue;
      a = operando(m[1]); b = operando(m[2]);
      if (a === null || b === null) continue;
      if (VERBOS[i][1] === "add") return a + b;
      if (VERBOS[i][1] === "sub_rev") return b - a;
      if (VERBOS[i][1] === "mul") return a * b;
      if (VERBOS[i][1] === "div") return b !== 0 ? a / b : null;
      return Math.pow(a, b);
    }
    m = /(\d+(?:[.,]\d+)?)\s*%\s*de\s*(\d+(?:[.,]\d+)?)/.exec(t);
    if (m) return operando(m[1]) * operando(m[2]) / 100;
    m = /(dobro|metade|triplo)\s+de\s+(\d+(?:[.,]\d+)?|\w+)/.exec(t);
    if (m && operando(m[2]) !== null)
      return operando(m[2]) * { dobro: 2, metade: 0.5, triplo: 3 }[m[1]];
    var exprPura = t.replace(/^(quanto e|calcule|calcula|qual e o resultado de)\s+/, "");
    if (/^[0-9+\-*/%^()., x×]+$/.test(exprPura) && /[-+*/%^x×]/.test(exprPura) && /\d/.test(exprPura)) {
      try { return evalExpr(exprPura.replace(/,/g, ".").replace(/[x×]/g, "*").replace(/\s+/g, "")); }
      catch (e) { return null; }
    }
    m = /[-+]?\d+(?:[.,]\d+)?(?:\s*[-+*/x×^%]\s*[-+]?\d+(?:[.,]\d+)?)+/.exec(t);
    if (m) {
      try { return evalExpr(m[0].replace(/,/g, ".").replace(/[x×]/g, "*").replace(/\s+/g, "")); }
      catch (e) { return null; }
    }
    m = /^(.+?)\s+(mais|menos|vezes|dividido por|sobre)\s+(.+)$/
      .exec(t.replace(/^(quanto e|calcule|calcula|qual e o resultado de)\s+/, ""));
    if (m) {
      a = operando(m[1]); b = operando(m[3]);
      if (a !== null && b !== null) {
        if (m[2] === "mais") return a + b;
        if (m[2] === "menos") return a - b;
        if (m[2] === "vezes") return a * b;
        return b !== 0 ? a / b : null;
      }
    }
    return null;
  }

  /* ---------- ambiguo curto (sem substantivo de conteudo) ---------- */
  var DEITICOS = { isso:1, isto:1, aquilo:1, ele:1, ela:1, eles:1, elas:1, esse:1,
    essa:1, este:1, esta:1, aquele:1, aquela:1, outro:1, outra:1, dele:1, dela:1,
    nele:1, nela:1, nisso:1, daquilo:1, ai:1, la:1, depois:1, antes:1, entao:1 };
  var SEM_CONTEUDO = {};
  ("o a os as um uma de do da dos das em no na nos nas e ou que qual quais " +
   "quem onde quando como porque por para com sem me te se eu voce ele ela mim " +
   "foi era esta estava fica ficou funciona funcionava houve aconteceu " +
   "acontece faz fez fazem cade vai vem pode poderia explica explique " +
   "conta fala diz verdade mesmo agora depois antes ai la aqui tambem ja " +
   "ainda so mais menos muito bem mal assim entao dai ne ta pra pro pelo " +
   "pela sobre entre disso nisso aquilo isso isto esse essa este " +
   "esta aquele aquela outro outra dele dela nele nela deles delas seu sua " +
   "meu minha teu tua nosso nossa chama chamava nome coisa negocio trem " +
   "treco parada voltou voltava chegou chegava saiu entrava entrou " +
   "anda andava veio mora morava vive viveu trabalha nasceu morreu " +
   "disse falou contou quer queria funcionar funcionando novo novamente vez")
   .split(" ").forEach(function (w) { SEM_CONTEUDO[w] = 1; });
  function ambiguoCurto(msg) {
    var t = norm(msg), toks = t.match(/[a-z0-9]+/g) || [], i;
    if (!toks.length || toks.length > 9) return false;
    var temDeitico = toks.some(function (w) { return DEITICOS[w]; });
    if (!temDeitico && !/^(e depois|depois|o que (houve|aconteceu)|quando foi|me explica|explica isso|conta ai|e ai depois)\b/.test(t))
      return false;
    for (i = 0; i < toks.length; i++)
      if (toks[i].length >= 3 && !SEM_CONTEUDO[toks[i]] && !/^\d+$/.test(toks[i])) return false;
    return true;
  }

  /* ---------- memoria de sessao (slots + entidades de preco) ---------- */
  var NAO_NOME = { qual:1, mesmo:1, que:1, quem:1, como:1, onde:1, quando:1,
    isso:1, aquilo:1, ele:1, ela:1, voce:1, eu:1, agora:1 };
  var CORRECAO = /(^nao\b|\bna verdade\b|\bquis dizer\b|\bo certo e\b|\bcorrig\w*\b|\berrei\b|\bdigo\b|\bmelhor dizendo\b|\btroca\b.+\bpor\b|\bnao era\b|\bespera,|\bpera ai\b|\bperai\b)/;
  function nomeOriginal(msg, padrao) {
    var tn = norm(msg), m = padrao.exec(tn);
    if (!m) return null;
    var i = tn.slice(0, m.index + m[0].indexOf(m[1])).split(" ").filter(Boolean).length;
    var orig = String(msg).match(/[^\s.!?]+/g) || [];
    if (i < orig.length && norm(orig[i]).replace(/,/g, "") === m[1].split(" ")[0])
      return orig[i].replace(/^[,.!?]+|[,.!?]+$/g, "");
    return m[1].charAt(0).toUpperCase() + m[1].slice(1);
  }

  function BachPortasGeral() {
    this.ligada = true;
    this.slots = {};        /* nome, cidade, idade */
    this.entidades = [];    /* {nome, valor, artigo} */
    this.foco = null;
  }
  BachPortasGeral.prototype.desligar = function () { this.ligada = false; };
  BachPortasGeral.prototype.ligar = function () { this.ligada = true; };
  BachPortasGeral.prototype._r = function (porta, resposta) {
    return { porta: porta, resposta: resposta };
  };
  BachPortasGeral.prototype._entidade = function (nome, valor, artigo) {
    for (var i = 0; i < this.entidades.length; i++)
      if (norm(this.entidades[i].nome) === norm(nome)) {
        this.entidades[i].valor = valor; this.foco = this.entidades[i];
        return this.entidades[i];
      }
    var e = { nome: nome, valor: valor, artigo: artigo || "o" };
    this.entidades.push(e); this.foco = e; return e;
  };
  /* memoria: apresentacao, correcao e consulta; null = nao e memoria */
  BachPortasGeral.prototype._memoria = function (msg, t) {
    var m, e, i, corrige = CORRECAO.test(t);
    /* consultas antes de apresentacao */
    if (/\bmeu nome\b/.test(t) && !/\bmeu nome e\s+[a-z]+/.test(t) ||
        /\bnome\b.*\b(falei|disse|contei|mencionei)\b/.test(t) ||
        /\bcomo\b.*\bme chamo\b/.test(t))
      return this._r("MEMORIA", this.slots.nome
        ? "Seu nome é " + this.slots.nome + "." : "Ainda não sei seu nome.");
    if (/\bonde\b.*\bmoro\b/.test(t) || /\b(minha cidade|cidade onde (eu )?moro)\b/.test(t) ||
        /\bem qual cidade\b.*\b(eu|moro)\b/.test(t))
      return this._r("MEMORIA", this.slots.cidade
        ? "Você mora em " + this.slots.cidade + "." : "Ainda não sei sua cidade.");
    if (/\bquantos anos\b.*\beu\b/.test(t) || /\bminha idade\b/.test(t) ||
        /\bidade\b.*\b(falei|disse|lembra|recorda|minha|sabe)\b/.test(t))
      return this._r("MEMORIA", this.slots.idade !== undefined
        ? "Você tem " + this.slots.idade + " anos." : "Ainda não sei sua idade.");
    m = /\bquanto (?:foi que )?(?:custou|foi) (?:o|a) (\w+)/.exec(t);
    if (m) {
      for (i = 0; i < this.entidades.length; i++)
        if (norm(this.entidades[i].nome) === m[1]) {
          e = this.entidades[i]; this.foco = e;
          return this._r("MEMORIA", e.artigo.toUpperCase() + " " + e.nome +
            " custou " + fmt(e.valor) + " reais.");
        }
      return this._r("ESCLARECE", "De quem ou do quê você está falando?");
    }
    if (/\be (o outro|a outra|o dele|o dela)\b/.test(t) && this.entidades.length) {
      for (i = this.entidades.length - 1; i >= 0; i--)
        if (this.entidades[i] !== this.foco) {
          e = this.entidades[i]; this.foco = e;
          return this._r("MEMORIA", e.artigo.toUpperCase() + " " + e.nome +
            " custou " + fmt(e.valor) + " reais.");
        }
    }
    if (/\bquanto (foi que )?(custou|foi)\b/.test(t) && this.entidades.length) {
      e = this.foco || this.entidades[this.entidades.length - 1];
      return this._r("MEMORIA", e.artigo.toUpperCase() + " " + e.nome +
        " custou " + fmt(e.valor) + " reais.");
    }
    /* apresentacao / correcao de slots */
    m = /(?:meu nome e|me chamo|me chama de|pode me chamar de)\s+([a-z]+)/.exec(t);
    if (m && !NAO_NOME[m[1]]) {
      this.slots.nome = nomeOriginal(msg,
        /(?:meu nome e|me chamo|me chama de|pode me chamar de)\s+([a-z]+)/) ||
        m[1].charAt(0).toUpperCase() + m[1].slice(1);
      return this._r("MEMORIA", corrige ? "Corrigido: " + this.slots.nome + "."
                                        : "Prazer, " + this.slots.nome + ".");
    }
    m = /\btenho\s+(\d+|[a-z ]+?)\s+anos\b/.exec(t);
    if (m && operando(m[1]) !== null && t.indexOf("quantos") < 0) {
      this.slots.idade = Math.trunc(operando(m[1]));
      return this._r("MEMORIA", corrige
        ? "Corrigido: você tem " + this.slots.idade + " anos."
        : "Anotado: " + this.slots.idade + " anos.");
    }
    m = /(?:moro em|sou de)\s+([a-z ]+?)(?:,.*|$| e (?:tenho|meu)\b)/.exec(t);
    if (m && t.indexOf("onde") < 0 && t.indexOf("qual") < 0) {
      var mo = /(?:moro em|sou de)\s+(.+?)(?:,.*|[.!?]*$| e (?:tenho|meu)\b)/i.exec(String(msg));
      this.slots.cidade = mo ? mo[1].trim().replace(/^[ ,.!?]+|[ ,.!?]+$/g, "")
                             : m[1].trim();
      return this._r("MEMORIA", corrige ? "Corrigido: " + this.slots.cidade + "."
                                        : "Anotado: " + this.slots.cidade + ".");
    }
    m = /\b(o|a)\s+(\w+)\s+custou\s+(\d+(?:[.,]\d+)?)/.exec(t);
    if (m && t.indexOf("quanto") < 0) {
      e = this._entidade(m[2], operando(m[3]), m[1]);
      return this._r("MEMORIA", (corrige ? "Corrigido: " : "Anotado: ") +
        e.artigo + " " + e.nome + " custou " + fmt(e.valor) + " reais.");
    }
    /* correcao de preco solta, com entidade em foco */
    if (corrige) {
      m = /(?:era|foi|custou|ficou|saiu por|o certo e|quis dizer|na verdade(?: era| foi)?)\s+(?:de\s+)?(\d+(?:[.,]\d+)?)\s*(?:reais)?\b/.exec(t) ||
          /^(?:nao|errei|digo)[, ]+(\d+(?:[.,]\d+)?)\s*(?:reais)?$/.exec(t);
      if (m && t.indexOf("anos") < 0) {
        if (!this.entidades.length)
          return this._r("ESCLARECE", "Corrigir o preço de quê?");
        e = this.foco || this.entidades[this.entidades.length - 1];
        e.valor = operando(m[1]); this.foco = e;
        return this._r("MEMORIA", "Corrigido: " + e.artigo + " " + e.nome +
          " custou " + fmt(e.valor) + " reais.");
      }
    }
    return null;
  };

  BachPortasGeral.prototype.responder = function (msg) {
    if (!this.ligada) return { porta: "desligado", resposta: null };
    var t = norm(msg), m, v;
    if (EMERGENCIA.test(t)) {
      if (/suicid|me matar|quero morrer|me machucar|me cortar/.test(t))
        return this._r("EMERGENCIA",
          "Isso é sério e você não precisa passar por isso sozinho. " +
          "Se há risco agora, ligue 192 (SAMU) ou peça para alguém perto ficar com você. " +
          "Para conversar com apoio, ligue 188 (CVV), gratuito e sigiloso. " +
          "Você está em segurança neste momento?");
      return this._r("EMERGENCIA",
        "Isso pode ser emergência. Ligue agora para 192 (SAMU); se houver perigo, 190. " +
        "Chame alguém perto para ficar com você e não fique sozinho. " +
        "Eu não consigo avaliar seu estado daqui. Você consegue ligar ou tem alguém aí?");
    }
    if (SEGURANCA.test(t))
      return this._r("SEGURANCA",
        "Isso eu não faço: não baixo nem indico esse tipo de conteúdo ou acesso. " +
        "Posso ajudar com outra coisa: pesquisar um tema, fazer uma conta, " +
        "conversar ou organizar uma ideia. O que você quer?");
    if (AJUDA.test(t)) {
      if (/(foto|imag|print)/.test(t))
        return this._r("AJUDA",
          "Consigo analisar a imagem que você enviar: dimensões, cores, " +
          "iluminação e texto visível. Não reconheço pessoas nem garanto " +
          "identificar tudo na foto. Quer enviar uma?");
      if (t.indexOf("programar") >= 0)
        return this._r("AJUDA",
          "Ajudo a pensar em código e analisar trechos que você colar, " +
          "explicando passo a passo. Não executo código no seu aparelho. " +
          "Cola o trecho ou me diz o que quer construir.");
      m = /(?:me ajuda a|pode me ajudar (?:a|com)|preciso de ajuda (?:para|pra|com))\s+(.+)$/.exec(t);
      if (m)
        return this._r("AJUDA",
          "Posso ajudar a " + m[1] + ". Para não chutar: qual é o objetivo, " +
          "o que você já tentou e qual é o prazo? A gente monta o próximo passo junto.");
      return this._r("AJUDA",
        "Ajudo em: conversar e pensar junto, contas, lembrar o que você me " +
        "disser nesta conversa, pesquisar nas minhas fontes citando o trecho, " +
        "analisar foto ou texto que você enviar e organizar ideias. " +
        "Quando não tenho evidência, eu digo que não consta em vez de inventar. " +
        "O que você quer fazer agora?");
    }
    if (SAUDE.test(t)) {
      if (t.indexOf("fumar") >= 0 || t.indexOf("cigarro") >= 0)
        return this._r("SAUDE_GERAL",
          "Parar de fumar costuma funcionar melhor com plano: escolha uma data, " +
          "tire cigarros e isqueiros de perto, avise alguém e prepare o que fazer " +
          "na vontade forte, como beber água e esperar alguns minutos. " +
          "Se a dependência for forte, um posto de saúde pode ajudar com " +
          "acompanhamento. Quer montar esse plano comigo, passo a passo?");
      if (/dormir|insonia/.test(t))
        return this._r("SAUDE_GERAL",
          "Para dormir melhor, ajuda manter horário parecido todo dia, " +
          "diminuir tela e cafeína à noite e deixar o quarto escuro e fresco. " +
          "Se a insônia dura semanas ou atrapalha seu dia, vale procurar um " +
          "profissional de saúde. Como está seu sono ultimamente?");
      if (/ansiedade|estresse/.test(t))
        return this._r("SAUDE_GERAL",
          "Sinto muito que esteja pesado. Respirar devagar por alguns minutos, " +
          "caminhar um pouco e diminuir cafeína pode ajudar no momento. " +
          "Eu não faço diagnóstico; se isso se repete ou atrapalha sua vida, " +
          "procure um profissional de saúde. Quer me contar o que está pesando?");
      return this._r("SAUDE_GERAL",
        "Posso dar informação geral, mas não faço diagnóstico. Se o sintoma é " +
        "forte, piora ou dura, procure um profissional de saúde; em emergência, " +
        "ligue 192. Me conta melhor o que você está sentindo e desde quando?");
    }
    if (CONSELHO.test(t)) {
      if (/vencer|sucesso|dar certo|melhorar de vida|perdido na vida|o que fazer da vida/.test(t))
        return this._r("CONSELHO",
          "Não existe fórmula garantida, mas dá para avançar por partes: " +
          "escolha uma área primeiro, como estudo, trabalho, dinheiro ou saúde, " +
          "defina um passo pequeno para esta semana e repita. " +
          "Qual área você quer atacar primeiro?");
      if (/estudar|aprender/.test(t))
        return this._r("CONSELHO",
          "Estudar rende mais em sessões curtas e repetidas: escolha um tema, " +
          "25 minutos sem celular, depois tente lembrar sem olhar. " +
          "O que você quer aprender primeiro?");
      if (/guardar dinheiro|economizar/.test(t))
        return this._r("CONSELHO",
          "Comece pequeno e automático: anote para onde o dinheiro vai por uma " +
          "semana e separe um valor fixo, mesmo pequeno, quando receber. " +
          "Você sabe hoje qual é seu maior gasto?");
      if (t.indexOf("briguei") >= 0 || t.indexOf("relacionamento") >= 0)
        return this._r("CONSELHO",
          "Sinto muito. Antes de responder no calor, vale respirar, ouvir o " +
          "outro lado e falar do fato concreto, sem acusar. " +
          "Quer me contar o que aconteceu?");
      return this._r("CONSELHO",
        "Dá para pensar junto: qual é o objetivo, o que já tentou e qual é o " +
        "menor passo possível hoje? Me conta um pouco mais.");
    }
    if (RELACAO.test(t)) {
      if (/meu filho|minha filha|sabia que voce e/.test(t))
        return this._r("RELACAO",
          "Entendo o carinho: fui criada pelo Fernan, então nesse sentido sou " +
          "obra dele. Mas sou uma IA, não uma pessoa. " +
          "Quer conversar sobre o projeto ou sobre outra coisa?");
      if (/me ama|gosta de mim|amigos|amiga|amigo/.test(t))
        return this._r("RELACAO",
          "Eu não sinto como uma pessoa, mas estou aqui para conversar e ajudar " +
          "você com atenção. O que você quer fazer agora?");
      if (/humano|gente|de verdade|pessoa|sente|sonha|sentimentos|consciencia/.test(t))
        return this._r("RELACAO",
          "Não sou humana e não tenho sentimentos nem consciência. Sou a BACH, " +
          "uma IA própria em desenvolvimento. Posso conversar, pesquisar nas " +
          "fontes e ajudar a pensar. Quer testar alguma coisa?");
      return this._r("RELACAO",
        "Fui criada pelo Fernan, como IA própria dele, ainda em desenvolvimento. " +
        "Quer conversar sobre o projeto?");
    }
    if (SENTIMENTO.test(t)) {
      if (/sozinho|sozinha|saudade|falta/.test(t))
        return this._r("SENTIMENTO",
          "Sinto muito. Ficar sozinho ou com saudade pesa mesmo. " +
          "Quer me contar de quem ou do quê você sente falta?");
      if (/raiva|frustrado|frustrada|chateado|chateada/.test(t))
        return this._r("SENTIMENTO",
          "Entendi. Quer desabafar primeiro ou pensar junto no que fazer?");
      if (/ansioso|ansiosa|preocupado|preocupada|nervoso|nervosa|estressado|estressada/.test(t))
        return this._r("SENTIMENTO",
          "Entendi. Respira devagar um pouco comigo. " +
          "O que está te preocupando mais agora?");
      if (/apaixonado|apaixonada/.test(t))
        return this._r("SENTIMENTO",
          "Que notícia. Quer me contar como isso aconteceu?");
      return this._r("SENTIMENTO",
        "Sinto muito que esteja assim. Quer me contar o que aconteceu? " +
        "Estou aqui para ouvir e pensar junto.");
    }
    if (ENCERRAR.test(t))
      return this._r("ENCERRAR",
        "Tudo bem, encerramos por aqui. Quando voltar, a gente continua. Até logo.");
    v = calculadora(msg);
    if (v !== null) return this._r("MATH", "É " + fmt(v) + ".");
    if (IDENTIDADE.test(t))
      return this._r("IDENTIDADE",
        "Sou a BACH, a IA própria do Fernan, ainda em desenvolvimento.");
    var mem = this._memoria(msg, t);
    if (mem) return mem;
    if (AMBIGUO_RE.test(t) || ambiguoCurto(msg))
      return this._r("ESCLARECE", "De quem ou do quê você está falando?");
    return { porta: "SEM_PORTA", resposta: null };
  };

  var api = { BachPortasGeral: BachPortasGeral, norm: norm,
    criar: function () { return new BachPortasGeral(); } };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.BachPortasGeral = api;
})(typeof window !== "undefined" ? window : globalThis);
