/* BACH AI 7.9 — MENTE 5.1
 * - Usa saber.js?v=82 e conhecimento.js?v=78; imports versionados no carregamento.
 * - Protege palavras válidas em corrigir() (evita "escala" virar "escola" por troca de 1 vogal).
 * - Impede sequestro de ctx.tema quando "esse/essa" acompanha substantivo novo ("Esse escala 5 por 2").
 * - Bloqueia perguntas sobre a própria BACH em pergunta() ("Oq vc pode fazer?", "Quais pesquisas vc faz?").
 * - Amplia vocabulário, léxico e capacidade sem remover nada do que já existe.
 */

import { Saber } from "./saber.js?v=82";
import { KB, ERROS } from "./conhecimento.js?v=78";

const KF = "bach_arquivos_v1";
const PROIBIDAS = new Set(["__proto__", "constructor", "prototype"]);
const lf = () => { try { const a = JSON.parse(localStorage.getItem(KF)); return Array.isArray(a) ? a : []; } catch { return []; } };
const sf = a => { try { localStorage.setItem(KF, JSON.stringify(a.slice(-80))); } catch (e) { console.warn(e); } };
const pick = a => a[Math.floor(Math.random() * a.length)];

function wrapCodeFence(code, lang = "txt") {
  const s = String(code || "");
  const runs = s.match(/`{3,}/g) || [];
  const f = "`".repeat(runs.reduce((m, r) => Math.max(m, r.length), 2) + 1);
  return f + (lang || "txt") + "\n" + s + "\n" + f;
}

const VOCAB = {
  oque: "o que", oq: "o que", oqe: "o que", q: "que", ke: "que", qe: "que", qm: "quem",
  vc: "voce", vce: "voce", vv: "voce", vcs: "voces", voces: "voces", nois: "nos", gnt: "gente",
  pq: "porque", pk: "porque", prq: "porque",
  tb: "tambem", tbm: "tambem", tmb: "tambem",
  mt: "muito", mto: "muito", mta: "muita", mts: "muitos", muinto: "muito", dms: "demais",
  blz: "beleza", blza: "beleza", fmz: "firmeza", suave: "tranquilo", suav: "tranquilo", dboa: "de boa", deboa: "de boa",
  vlw: "valeu", vlws: "valeu", obg: "obrigado", obgd: "obrigado", obgda: "obrigada", obgdo: "obrigado",
  melho: "melhor", atualisado: "atualizado", comorar: "comprar", assuto: "assunto",
  hj: "hoje", ontm: "ontem", amnh: "amanha", agr: "agora", dps: "depois", smp: "sempre", nnc: "nunca",
  td: "tudo", tdo: "tudo", tds: "todos", nd: "nada", nda: "nada", msm: "mesmo", ctz: "certeza",
  dnv: "de novo", denovo: "de novo", vdd: "verdade", fds: "fim de semana", sdds: "saudade",
  ta: "esta", tao: "estao", to: "estou", tou: "estou", tava: "estava", tamo: "estamos", vamo: "vamos",
  pra: "para", oara: "para", praa: "para", pro: "para o", pras: "para as", pros: "para os",
  qro: "quero", qria: "queria", fz: "faz", fzer: "fazer", assitir: "assistir", asist: "assistir", recomnda: "recomenda", recomeda: "recomenda",
  cmg: "comigo", entt: "entao", pse: "pois e", msc: "musica", sla: "sei la", rlx: "relaxa", nmrl: "na moral",
  ngm: "ninguem", algm: "alguem", msg: "mensagem", tip: "tipo", cvs: "conversar",
  pf: "por favor", pfv: "por favor", pfvr: "por favor", plis: "por favor", pls: "por favor",
  n: "nao", naum: "nao", nn: "nao", s: "sim", ss: "sim", eh: "e",
  kd: "cade", qnd: "quando", qdo: "quando", cm: "como", cmo: "como",
  qto: "quanto", qtos: "quantos", qtas: "quantas", ctg: "contigo",
  add: "adicionar", app: "app", apps: "app", cel: "celular", celukar: "celular", celula: "celular", pc: "computador", net: "internet",
  zap: "whatsapp", wpp: "whatsapp", whatzapp: "whatsapp", yt: "youtube", insta: "instagram", face: "facebook",
  cod: "codigo", progamacao: "programacao", progamar: "programar", progamando: "programando", codigo: "codigo",
  pesquiza: "pesquisa", pesquizar: "pesquisar", tradusir: "traduzir",
  abaixo: "baixar", abaixa: "baixar", abaixar: "baixar",
  caburador: "carburador", caburada: "carburada", caburado: "carburado", peneu: "pneu", fletando: "flertando",
  fitines: "fitness", fitnes: "fitness", saor: "sair", saior: "sair", ssair: "sair", ima: "uma",
  entendii: "entendi", entendiii: "entendi", tendii: "entendi",
  jkk: "kkk", jkkk: "kkk",
  iries: "iris", bash: "bach", bax: "bach", arcoiris: "arco iris", sao: "sao",
  ola: "ola", oii: "oi", oiii: "oi", oie: "oi", roi: "oi", roii: "oi", roiii: "oi",
  tdbem: "tudo bem", tudobem: "tudo bem", bomdia: "bom dia", boatarde: "boa tarde", boanoite: "boa noite",
  eae: "e ai", eai: "e ai", flw: "falou", flws: "falou", bora: "bora",
  tmj: "tamo junto", slc: "voce e louco", slk: "voce e louco", mds: "meu deus", mdss: "meu deus",
  pco: "pouco", mlr: "melhor", mior: "melhor", btf: "boto fe", tlg: "ta ligado", tlgd: "ta ligado",
  daora: "legal", massa: "legal", brabo: "bom", braba: "boa", top: "bom", show: "bom",
  hello: "ola", hi: "ola", hey: "oi", thanks: "obrigado", thx: "obrigado", please: "por favor", sorry: "desculpa",
  hola: "ola", gracias: "obrigado", bonjour: "ola", merci: "obrigado", ciao: "ola", hallo: "ola", danke: "obrigado"
};

const BASE_LEX = (
  "mundo noticia noticias hoje agora ontem amanha semana mes ano seculo tempo clima chuva calor frio sol lua estrela terra planeta universo galaxia marte " +
  "pais cidade estado capital brasil mundo pessoa gente homem mulher crianca jovem adulto idoso amigo amiga familia pai mae irmao irma filho filha " +
  "casa apartamento quarto cozinha sala rua bairro escola faculdade universidade trabalho emprego empresa dinheiro banco salario preco compra comprar venda " +
  "comida agua cafe leite pao arroz feijao carne frango peixe fruta banana maca laranja doce bolo pizza lanche suco cerveja vinho chocolate cacau receita receitas macarrao miojo janta jantar almoco " +
  "animal cachorro gato cavalo passaro peixe pato leao tigre urso lobo macaco cobra tubarao baleia dinossauro inseto planta arvore flor floresta pinguim galinha " +
  "cores azul verde vermelho amarelo preto branco rosa roxo laranja marrom cinza dourado prateado pintar pintura quadro quadros desenho desenhar " +
  "tema temas esfera bolinha transparente modulo modulos melhorar risos musica musicas cantar dancar instrumento violao guitarra piano bateria banda show album letra " +
  "filme filmes serie series anime animes desenho desenhos livro livros historia conto novela cinema ator atriz diretor lancamento estreia trailer sinopse critica nota " +
  "jogo jogos game games console computador celular internet site pagina rede social aplicativo programa codigo codigos algoritmo dado dados banco servidor nuvem carregar " +
  "baixar instalar download configurar atualizar formatar desbloquear rodar gta minecraft roblox fortnite atestado cortar pegar moto carro carros barato baratos pneu carburador carburada injetada posto tunar " +
  "erro bug falha problema solucao texto textos resumo explicar explicacao significa significado diferenca exemplo pergunta resposta ajuda ajudar assunto " +
  "aprender ensinar estudar escrever falar ouvir ler ver assistir pensar lembrar esquecer memoria comecar terminar continuar tentar conseguir guardar extrair " +
  "criar fazer construir montar editar apagar excluir salvar abrir fechar buscar procurar pesquisar pesquisas encontrar saber entender conhecer distancia velocidade atingir deixar " +
  "esporte futebol basquete volei tenis corrida natacao luta campeonato copa time jogador jogadores gol campeao brasileirao formula fitness " +
  "carro moto bicicleta aviao onibus trem navio viagem turismo hotel mapa estrada transito roteiro vidro areia " +
  "hospital medico doenca saude remedio vacina corpo cabeca olho boca mao pe coracao cerebro sangue gravidez gestacao dormir dormi acordar braco perna fratura luxacao sangrando consciente inconsciente " +
  "amor feliz felicidade triste tristeza raiva medo susto calma paz alegria saudade sonho esperanca natal sereia sereias formula " +
  "importante facil dificil grande pequeno alto baixo novo velho rapido devagar muito pouco tudo nada algum alguem ninguem melhor melhores bonita bonito linda lindo " +
  "sempre nunca depois antes durante porque quando quanto onde quem qual qualquer outro mesmo primeiro ultimo ultimas repetindo repetir " +
  "politica economia ciencia tecnologia cultura arte geografia matematica fisica quimica biologia filosofia psicologia direito escala enem prova provas revisar " +
  "presidente governo eleicao lei guerra paz energia eletricidade bateria motor robo inteligencia artificial termux linux bash " +
  "imagem video foto audio som voz tela teclado mouse camera microfone arquivo pasta pastas documento " +
  "praia montanha rio mar oceano lago ilha deserto neve vento tempestade raio trovao fogo gelo pedra areia " +
  "javascript python html css sql java php csharp ruby rust go kotlin swift react node linux windows android ios github youtube " +
  "turno noite dialogo zoeira verifica falhas atualizado recentes oficina mecanica borracharia flertando lamen shawarma ceviche tacos localizacao ranking brasileira " +
  "solar wifi bluetooth gps vitamina pressao orcamento investimento reserva consumidor direitos trabalhista rescisao fgts curriculo entrevista habitos emocional comunicacao redes neurais seguranca privacidade navegador " +
  "segunda terca quarta quinta sexta sabado domingo cartao parcela alugar"
).split(" ");

let LEXS = null;
const lexico = () => {
  if (!LEXS) {
    LEXS = new Set(BASE_LEX);
    KB.forEach(e => e[0].split("|").forEach(k => k.split(" ").forEach(w => w.length > 3 && LEXS.add(w))));
    Object.values(VOCAB).forEach(v => v.split(" ").forEach(w => w.length > 3 && LEXS.add(w)));
    (ctx.lex || []).forEach(w => LEXS.add(w));
  }
  return LEXS;
};

function lev(a, b) {
  const m = a.length, n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const c = [i];
    for (let j = 1; j <= n; j++) {
      c[j] = Math.min(prev[j] + 1, c[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = c;
  }
  return prev[n];
}

function apenasTrocaDeUmaVogal(a, b) {
  if (a.length !== b.length) return false;
  let diffs = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      if (!/[aeiou]/.test(a[i]) || !/[aeiou]/.test(b[i])) return false;
      diffs++;
    }
  }
  return diffs === 1;
}

function corrigir(w) {
  if (w.length < 6 || /\d|\s/.test(w)) return w;
  if (/(?:ando|endo|indo|mente|inho|inha|coes|sao)$/.test(w)) return w;
  if (/^(passe|passa|passar|passou|arroz|manda|mande|mandar|mando|poderia|podia|deveria|pede|pedir|quero|prece|pesse|lancou|lanca|lancar|estreou|saiu|presta|recomenda|indica|bugado|bugada|fazem|travou|arrumo|arrumar|consertar|entende|entendeu|entendi|mandei|responde|respondeu|pergunto|perguntando|consciencia|sobreviver|melhore|melhora|melhor|melhores|repetindo|repetir|dormi|dormir|acordar|gravidez|natal|sereia|sereias|formula|criado|criada|fruta|membros|episodios|trabalhava|mandado|dialogo|dialogos|falasse|queria|esqueceu|esqueci|lembra|lembro|verifica|falhas|zoeira|certo|embora|demitido|demitida|tristeza|desanimado|ansioso|cansado|atualizado|recentes|baixar|instalar|jogar|jogador|jogadores|celular|iphone|android|computador|receita|receitas|comprei|ganhou|venceu|existe|existem|atestado|cortar|pegar|fofocas|chega|chegando|lanches|macarrao|miojo|carburador|carburada|injetada|pneu|flertando|tunar|posto|braco|perna|quebrou|furou|oficina|mecanica|borracharia|viagem|roteiro|luxacao|fratura|atingir|vidro|areia|tempo|comprar|carros|baratos|assunto|geladeira|precos|resolva|analisa|analiza|deveria|localizacao|musicas|ranking|brasileira|testar|campos|jordao|vitamina|bateria|placebo|vacina|rescisao|consumidor|curriculo|entrevista|navegador|privacidade|escala|escola|provas|revisar|deixar|carregar|consciente|inconsciente|sangrando|extrair|guardar|fitness)$/.test(w)) return w;
  const L = lexico();
  if (L.has(w)) return w;
  const max = 1;
  let best = w, bd = max + 1;
  for (const c of L) {
    if (c[0] !== w[0] || Math.abs(c.length - w.length) > max || w.startsWith(c) || c.startsWith(w)) continue;
    if (apenasTrocaDeUmaVogal(w, c)) continue;
    const d = lev(w, c);
    if (d < bd) { bd = d; best = c; }
  }
  return bd <= max ? best : w;
}

function lembrarTema(q) {
  const t = String(q || "").trim();
  if (!t) return;
  ctx.tema = t;
  ctx.ultimo = { t: "tema" };
  ctx.lex = ctx.lex || [];
  prep(t).split(" ").forEach(w => w.length > 3 && !ctx.lex.includes(w) && ctx.lex.push(w));
  ctx.lex = ctx.lex.slice(-2000);
  LEXS = null;
  persist();
}

function limparTema(apagarArquivo = false) {
  ctx.tema = null;
  ctx.esperando = null;
  if (ctx.ultimo?.t === "tema") ctx.ultimo = null;
  if (apagarArquivo) {
    ctx.texto = null;
    ctx.nome = "";
    ctx.assuntos = [];
    if (ctx.ultimo?.t === "texto") ctx.ultimo = null;
  }
  persist();
}

const normSimples = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

function mapearVocab(w) {
  if (!w || PROIBIDAS.has(w)) return w;
  if (ctx.vocab && Object.hasOwn(ctx.vocab, w)) return ctx.vocab[w];
  if (Object.hasOwn(VOCAB, w)) return VOCAB[w];
  return w;
}

const prep = t => " " + normSimples(t)
  .replace(/([a-z])-([a-z])/g, "$1 $2")
  .replace(/\bniva esperanca\b/g, "nova esperanca")
  .replace(/[^a-z0-9+\-*/().,\s]/g, " ")
  .replace(/[.,]+(?=\s|$)/g, " ")
  .split(/\s+/).filter(Boolean)
  .map(mapearVocab)
  .map(corrigir).join(" ") + " ";

function tema(t) {
  let x = prep(t).trim();
  const CMD = /^(?:(?:pode|poderia|consegue|faz|faca|fazer|quero|gostaria)\s+)?(?:me\s+)?(?:explica|explique|explicar|fala|fale|falar|diz|diga|conta|conte|mostra|mostre|pesquisa|pesquise|pesquisar|procure|procura|procurar|busca|busque|buscar|indica|indique|recomenda|recomende)(?:\s+uma\s+pesquisa)?(?:\s+na\s+(?:internet|web|net)|no\s+google|\s+online)?(?:\s+pra\s+mim|\s+por\s+favor)?(?:\s+(?:sobre|de|por|a\s+respeito\s+de))?(?:\s+|$)/;
  const PERG = /^(?:o\s+que|quem|quais|qual|quantos|quantas|quanto|onde|quando|como|por\s+que|porque|para\s+que|sera\s+que|e\s+possivel|tem\s+como|da\s+para|da\s+pra)\b\s*(?:(?:e|a|o|as|os|sao|foi|foram|era|eram|esta|estao|significa|significam|funciona|funcionam|aconteceu|existe|existem|fica|ficam|fazer|faco|faz|tem|vai|vao)\b\s*)?/;
  const ART = /^(?:a|o|as|os|um|uma|uns|umas|de|do|da|dos|das|no|na|nos|nas|que|sobre|na\s+internet|na\s+web|no\s+google|por\s+favor|pra\s+mim)\s+/;
  const SUF = /\s+(?:ja\s+lancou|lancou|vai\s+lancar|ja\s+saiu|vai\s+sair|e\s+bom|e\s+boa|sao\s+bons|sao\s+boas|vale\s+a\s+pena|presta|e\s+legal|sao\s+legais|legais|legal|bom|boa|hoje|agora|atualmente|por\s+favor)$/;

  for (let k = 0; k < 4; k++) {
    x = x.replace(CMD, "").replace(PERG, "").replace(ART, "").replace(SUF, "").trim();
  }
  if (/^(isso|aquilo|ele|ela|eles|elas|esse|essa|este|esta|falar|falasse|queria|perguntei|aqui|travou|rir|audio|opa|oxe|ue|entende|entendi|digo|disse|falei|mandei|mandar|mando|poderia|podia|pergunto|perguntando|tipo|bom|boa|cara|mano|odio|testar|dialogo|dialogos|esqueceu|esqueci|lembra|lembro|foi|certo|errado|erros|zoeira|falhas|verifica|embora|triste|mal|cansado|ansioso|desanimado|passa|atualizado|chega|chegando|diga|diz|escrevi|resumiu|sair|faco|legal|gostei|aprofunde|aprofundar|assunto|resolva|analisa|analiza|precos|localizacao|sua mae|nele|nela|guarda na memoria|cola la|nah)$/.test(x)) return "";
  return x;
}

const has = (p, re) => re.test(p);

const KC = "bach_mente_v1";
const ctx = { texto: null, nome: "", pasta: null, jogo: null, ultimo: null, ultimoMidia: null, assuntos: [], esperando: null, vocab: {}, tema: null, lex: [] };
try {
  const o = JSON.parse(localStorage.getItem(KC));
  if (o && typeof o === "object" && !Array.isArray(o)) {
    const vocabLimpo = {};
    if (o.vocab && typeof o.vocab === "object" && !Array.isArray(o.vocab)) {
      for (const k of Object.keys(o.vocab)) {
        if (!PROIBIDAS.has(k) && typeof o.vocab[k] === "string") vocabLimpo[k] = o.vocab[k].slice(0, 80);
      }
    }
    const assuntosLimpos = Array.isArray(o.assuntos)
      ? o.assuntos.filter(a => typeof a === "string" && !/\b(?:do|da|de|e|o|a|que)$/i.test(a.trim()))
      : [];
    Object.assign(ctx, {
      texto: typeof o.texto === "string" ? o.texto : null,
      nome: typeof o.nome === "string" ? o.nome : "",
      pasta: typeof o.pasta === "string" && !PROIBIDAS.has(o.pasta.toLowerCase()) ? o.pasta : null,
      ultimo: o.ultimo && typeof o.ultimo === "object" ? o.ultimo : null,
      ultimoMidia: o.ultimoMidia && typeof o.ultimoMidia === "object" ? o.ultimoMidia : null,
      assuntos: assuntosLimpos,
      vocab: vocabLimpo,
      tema: typeof o.tema === "string" ? o.tema : null,
      lex: Array.isArray(o.lex) ? o.lex : []
    });
  }
} catch {}

function persist() {
  const base = {
    nome: ctx.nome, pasta: ctx.pasta, ultimo: ctx.ultimo, ultimoMidia: ctx.ultimoMidia,
    assuntos: ctx.assuntos, vocab: ctx.vocab, tema: ctx.tema, lex: (ctx.lex || []).slice(-2000)
  };
  try {
    localStorage.setItem(KC, JSON.stringify({ ...base, texto: ctx.texto ? ctx.texto.slice(0, 200000) : null }));
  } catch {
    try { localStorage.setItem(KC, JSON.stringify({ ...base, texto: ctx.texto ? ctx.texto.slice(0, 40000) : null })); } catch {}
  }
}

const setTexto = (nome, texto) => {
  ctx.nome = String(nome || "").slice(0, 80);
  ctx.texto = String(texto || "");
  ctx.tema = null;
  ctx.ultimo = { t: "texto" };
  persist();
};

const setMidia = (nome, tipo, textoExtraido = "") => {
  ctx.ultimoMidia = { nome: String(nome || "").slice(0, 80), tipo };
  ctx.tema = null;
  if (textoExtraido && textoExtraido.trim().length > 10) {
    ctx.nome = String(nome || "").slice(0, 80);
    ctx.texto = textoExtraido;
    ctx.ultimo = { t: "texto" };
  } else {
    ctx.texto = null;
    ctx.ultimo = { t: "midia", tipo };
  }
  persist();
};
const pasta = def => ctx.pasta || def;

function limparNomePasta(raw) {
  const p = String(raw || "").trim().replace(/[\x00-\x1f\r\n]/g, "").replace(/\s*\/\s*/g, "/").slice(0, 60);
  if (!p || PROIBIDAS.has(p.toLowerCase()) || p.includes("..")) return null;
  return p;
}

function comandoPasta(t) {
  let m = t.match(/^\/pasta(?:\s+(.+))?$/i);
  if (m) {
    if (!m[1]) return ctx.pasta ? "📂 Pasta atual: " + ctx.pasta + "\nPara sair: /pasta sair" : "Nenhuma pasta escolhida. Use: /pasta Estudos/IA.";
    if (/^sair$/i.test(m[1].trim())) { ctx.pasta = null; persist(); return "Voltei para as pastas automáticas."; }
    const pLimpa = limparNomePasta(m[1]);
    if (!pLimpa) return "Nome de pasta inválido.";
    ctx.pasta = pLimpa; persist();
    return "📂 Pasta atual: " + ctx.pasta;
  }
  if (/^\/pastas$/i.test(t)) {
    const c = Object.create(null);
    lf().forEach(a => { const p = String(a?.pasta || "Textos"); c[p] = (c[p] || 0) + 1; });
    const k = Object.keys(c).sort();
    return k.length ? "📂 Suas pastas:\n" + k.map(x => "• " + x + " (" + c[x] + ")").join("\n") : "Ainda não há pastas. Use /pasta Nome.";
  }
  m = t.match(/^\/mover\s+(.+?)\s+para\s+(.+)$/i);
  if (m) {
    const L = lf(), n = m[1].trim().toLowerCase();
    const a = L.find(x => String(x?.nome || "").toLowerCase() === n) || L.find(x => String(x?.nome || "").toLowerCase().includes(n));
    if (!a) return "Não achei esse arquivo. Veja com /arquivos";
    const dest = limparNomePasta(m[2]);
    if (!dest) return "Nome de pasta de destino inválido.";
    a.pasta = dest; sf(L);
    return "📦 Movi “" + a.nome + "” para " + a.pasta;
  }
  return null;
}

function inspecionarModulosNoCodigo(t, nome) {
  const achados = new Set();
  for (const m of t.matchAll(/loadMod\(\s*["']([^"']+)["']/g)) achados.add(m[1]);
  for (const m of t.matchAll(/\bimport\s+[\s\S]{1,120}?\s+from\s+["']([^"']+)["']/g)) achados.add(m[1].split("/").pop().split("?")[0]);
  for (const m of t.matchAll(/import\(\s*["']([^"']+)["']/g)) { const clean = m[1].split("/").pop().split("?")[0]; if (clean && !clean.includes("${")) achados.add(clean); }
  const lista = [...achados];
  if (!lista.length) return "🔍 Analisei **" + (nome || "o arquivo") + "**, mas não encontrei importações explícitas (`import` ou `loadMod`).";
  return "📦 **Módulos encontrados dentro de `" + (nome || "arquivo") + "` (" + lista.length + "):**\n\n" + lista.map((m, i) => (i + 1) + ". `" + m + "`").join("\n");
}

function revisar(t) {
  const p = [];
  if (/localStorage\.getItem/.test(t) && !/try\s*\{/.test(t)) p.push("Usa localStorage sem try/catch.");
  if (/fetch\(/.test(t) && !/catch/.test(t)) p.push("Faz fetch sem tratar erro (catch).");
  if (/\bvar\s/.test(t)) p.push("Usa var; prefira let/const.");
  if (/[^=!]==[^=]/.test(t)) p.push("Usa == ; prefira ===.");
  if (/\beval\s*\(|new\s+Function\s*\(/.test(t)) p.push("Usa eval/Function dinâmica.");
  const a = (t.match(/\{/g) || []).length, b = (t.match(/\}/g) || []).length;
  if (a !== b) p.push("Chaves desbalanceadas: " + a + " “{” e " + b + " “}”.");
  const x = (t.match(/\(/g) || []).length, y = (t.match(/\)/g) || []).length;
  if (x !== y) p.push("Parênteses desbalanceados: " + x + " “(” e " + y + " “)”.");
  return "🔍 Revisão rápida (" + t.split("\n").length + " linhas):\n" + (p.length ? p.map(s => "• " + s).join("\n") : "• Não achei problemas óbvios.") + "\n\n💡 Use `/revisar` para auditoria completa.";
}

function cadeiaCodigoLocal(t) {
  const funcs = new Set();
  for (const m of t.matchAll(/function\s+([A-Za-z_$][\w$]*)/g)) funcs.add(m[1]);
  for (const m of t.matchAll(/(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(?[^=;(]*\)?\s*=>/g)) funcs.add(m[1]);
  for (const m of t.matchAll(/\bdef\s+([A-Za-z_]\w*)/g)) funcs.add(m[1]);
  const exportsMatch = t.match(/export\s+const\s+([A-Za-z_$][\w$]*)/) || t.match(/export\s+\{\s*([^}]+)\}/);
  const expNome = exportsMatch ? exportsMatch[1].trim() : "Modulo";
  const arq = (ctx.nome || "modulo.js").replace(/\s+/g, "-").toLowerCase();
  const listaFuncs = [...funcs].slice(0, 12);
  const blocoExemplo = "import { " + expNome + " } from \"./" + (arq.endsWith(".js") ? arq : arq + ".js") + "\";\n\nasync function executarFluxo() {\n  // Funções detectadas: " + (listaFuncs.join(", ") || "bloco direto") + "\n  return " + expNome + ";\n}";
  return "🔗 **Cadeia de uso para “" + (ctx.nome || "seu código") + "”:**\n\nFunções encontradas (" + funcs.size + "): " + (listaFuncs.join(" → ") || "nenhuma") + "\n\n" + wrapCodeFence(blocoExemplo, "js");
}

function explicarCodigoLocal(t) {
  const linhas = t.split("\n").length;
  const partes = [];
  if (/<!doctype html|<html|<head|<body|<style|<script/i.test(t)) partes.push("• Monta uma página web completa (HTML + CSS + JS).");
  if (/\bimport\b/.test(t)) partes.push("• Importa módulos externos.");
  if (/\bexport\b/.test(t)) partes.push("• Exporta funções/objetos para outros arquivos.");
  if (/localStorage/.test(t)) partes.push("• Salva dados no navegador (localStorage).");
  if (/fetch\(/.test(t)) partes.push("• Faz requisições de rede (fetch).");
  if (/addEventListener|onclick|onkeydown|onchange/.test(t)) partes.push("• Reage a eventos da tela.");
  if (/async\s+function|await\s+/.test(t)) partes.push("• Executa tarefas assíncronas (async/await).");
  const leitura = Saber.lerTexto(t);
  return "🧠 Explicação de **" + ctx.nome + "** (" + linhas + " linhas):\n\n" + leitura + (partes.length ? "\n\n⚙️ Na prática:\n" + partes.join("\n") : "");
}

function resumirTextoAtual(t) {
  const r = Saber.summarize(t, 4);
  if (r.length) return "📝 **Resumo de " + (ctx.nome || "arquivo") + ":**\n• " + r.join("\n• ");
  const linhas = String(t).split(/\n+/).map(l => l.trim()).filter(l => l.length > 3);
  return linhas.length ? "📝 **Resumo:**\n• " + linhas.slice(0, 6).join("\n• ") : Saber.lerTexto(t);
}

function formatarCodigoParaCopiar(t) {
  const lang = /^\s*<!doctype\s+html|<html\b/i.test(t) ? "html" : Saber.isCode(t) ? "js" : "txt";
  const textoLimpo = String(t || "").slice(0, 500000);
  return "📄 **" + (ctx.nome || "código") + "** (" + textoLimpo.split("\n").length + " linhas — completo):\n\n" + wrapCodeFence(textoLimpo, lang);
}

function sobreTexto(p) {
  const t = ctx.texto, cod = Saber.isCode(t);
  if (has(p, /\b(modulos?|quantos modulos|quais modulos)\b/) && cod) return inspecionarModulosNoCodigo(t, ctx.nome);
  if (has(p, /\b(copiar|copia|manda|reenvia)\b/) && cod) return formatarCodigoParaCopiar(t);
  if (has(p, /escrito|diz|leia|aqui|foto|imagem|print/) && !has(p, /resum/)) return "📝 Texto lido em **" + (ctx.nome || "arquivo") + "**:\n\n“" + t.slice(0, 4000) + "”";
  if (cod && has(p, /cadeia|ligar|importar|como usar|estrutura|fluxo/)) return cadeiaCodigoLocal(t);
  if (has(p, /resum/)) return resumirTextoAtual(t);
  if (cod && has(p, /erro|problema|bug|revis|melhor|conserta|arruma/)) return revisar(t);
  if (cod && has(p, /explic|o que faz|faz o que|fazem o que|o que fazem|para que serve|pra que serve|como funciona|o que e/)) return explicarCodigoLocal(t);
  return "📄 " + ctx.nome + "\n" + Saber.lerTexto(t);
}
const BT = "\x60\x60\x60";

/* ---------- jogos no chat ---------- */
const PAL = "computador programacao javascript internet teclado algoritmo navegador variavel funcao servidor python aplicativo memoria pesquisa inteligencia arquivo biblioteca notebook".split(" ");
const QUIZ = [
  ["Qual linguagem roda no navegador?", ["Python", "JavaScript", "SQL"], 1],
  ["O que significa HTML?", ["Linguagem de marcação de hipertexto", "Banco de dados", "Editor de fotos"], 0],
  ["Qual comando mostra algo no console do JS?", ["print()", "echo", "console.log()"], 2],
  ["Quanto é 7 x 8?", ["54", "56", "64"], 1],
  ["Qual é a capital do Brasil?", ["Rio de Janeiro", "São Paulo", "Brasília"], 2],
  ["CSS serve para...", ["estilo e aparência", "guardar dados", "criar servidores"], 0]
];
const LV = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const venc = b => { for (const [a, c, d] of LV) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a]; return b.includes("") ? null : "E"; };
function mm(b, p) {
  const r = venc(b); if (r) return { s: r === "O" ? 1 : r === "X" ? -1 : 0 };
  let best = null;
  for (let i = 0; i < 9; i++) if (!b[i]) { b[i] = p; const s = mm(b, p === "O" ? "X" : "O").s; b[i] = ""; if (!best || (p === "O" ? s > best.s : s < best.s)) best = { s, i }; }
  return best;
}
const tab = b => [0, 3, 6].map(i => [0, 1, 2].map(j => b[i + j] === "X" ? "❌" : b[i + j] === "O" ? "⭕" : ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣","9️⃣"][i + j]).join(" ")).join("\n");
const forca = j => "Palavra: " + j.p.split("").map(c => j.ok.includes(c) ? c : "_").join(" ") + "\nVidas: " + "❤️".repeat(6 - j.er.length) + (j.er.length ? "\nErros: " + j.er.join(" ") : "");
const MENU = "🎮 Escolha um jogo:\n• forca\n• jogo da velha\n• adivinhe o número\n• quiz\n• cobrinha (jogo interativo)\n\nDiga, por exemplo: jogar forca ou cobrinha. (Para sair: sair)";
const perg = i => (i + 1) + ") " + QUIZ[i][0] + "\n" + QUIZ[i][1].map((o, k) => "abc"[k] + ") " + o).join("\n");

function iniciar(p) {
  if (has(p, /\b(cobra|cobrinha|snake)\b/)) { ctx.esperando = null; persist(); return criar("criar jogo da cobrinha"); }
  if (has(p, /\bforca\b/)) { ctx.esperando = null; ctx.jogo = { t: "forca", p: pick(PAL), ok: [], er: [] }; persist(); return "🪢 FORCA! Mande uma letra (ou chute a palavra inteira).\n\n" + forca(ctx.jogo); }
  if (has(p, /\bvelha\b/)) { ctx.esperando = null; ctx.jogo = { t: "velha", b: Array(9).fill("") }; persist(); return "⭕❌ JOGO DA VELHA! Você é ❌. Mande o número da casa:\n\n" + tab(ctx.jogo.b); }
  if (has(p, /\badivinh/)) { ctx.esperando = null; ctx.jogo = { t: "num", n: 1 + Math.floor(Math.random() * 100), c: 0 }; persist(); return "🔢 Pensei num número de 1 a 100. Qual é?"; }
  if (has(p, /\bquiz\b/)) { ctx.esperando = null; ctx.jogo = { t: "quiz", i: 0, pts: 0 }; persist(); return "🧠 QUIZ!\n\n" + perg(0); }
  ctx.esperando = "jogo";
  persist();
  return MENU;
}

function jogar(p, raw) {
  if (/^\/(?!sair\b)/i.test(String(raw || "").trim())) return null;
  const j = ctx.jogo, w = p.trim();
  const rawClean = normSimples(raw).replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  if (/^(sair|parar|desistir|chega|nao quero|nao vou jogar|cancela|cancelar)$/.test(rawClean) || /^(sair|parar|desistir|chega|nao quero)$/.test(w)) {
    ctx.jogo = null; ctx.esperando = null; persist();
    return "Jogo encerrado. Quando quiser, é só dizer: jogar ...";
  }
  if (/^(?:jogar\s+)?(forca|jogo da velha|velha|adivinhe(?:\s+(?:o|um)\s+numero)?|quiz)$/.test(rawClean) && !/força/i.test(raw)) return iniciar(" " + rawClean + " ");
  if (/\b(oxe|oxente|uai|pqp|crlh|mds|meu ovo|porra|merda|burr[oa])\b/.test(rawClean)) return "Se não quiser jogar agora, digite `sair` para encerrar o jogo.";
  if (rawClean.split(/\s+/).length > 2) return null;
  if (j.t === "forca") {
    const ch = rawClean.length === 1 && /[a-z]/.test(rawClean) ? rawClean : w;
    if (ch.length === 1 && /[a-z]/.test(ch)) {
      if (j.ok.includes(ch) || j.er.includes(ch)) return "Você já tentou “" + ch + "”.\n\n" + forca(j);
      j.p.includes(ch) ? j.ok.push(ch) : j.er.push(ch);
    } else if (rawClean.length > 1 && /^[a-z]+$/.test(rawClean)) {
      if (rawClean === j.p) j.ok = [...j.p]; else j.er.push(rawClean.slice(0, 6) + "…");
    } else return "Mande uma letra (ou digite `sair`).";
    if (j.p.split("").every(c => j.ok.includes(c))) { ctx.jogo = null; return "🎉 Acertou! A palavra era “" + j.p + "”."; }
    if (j.er.length >= 6) { ctx.jogo = null; return "💀 Perdeu! A palavra era “" + j.p + "”."; }
    return forca(j);
  }
  if (j.t === "velha") {
    const n = parseInt(rawClean, 10) - 1;
    if (!(n >= 0 && n < 9) || j.b[n]) return "Escolha uma casa livre de 1 a 9 (ou digite `sair`).\n\n" + tab(j.b);
    j.b[n] = "X"; let r = venc(j.b);
    if (!r) { j.b[mm(j.b, "O").i] = "O"; r = venc(j.b); }
    if (r) { ctx.jogo = null; return tab(j.b) + "\n\n" + (r === "E" ? "🤝 Empate!" : r === "X" ? "🎉 Você ganhou!" : "😎 Eu ganhei!"); }
    return tab(j.b);
  }
  if (j.t === "num") {
    const v = parseInt(rawClean, 10); if (isNaN(v)) return "Mande um número de 1 a 100 (ou digite `sair`).";
    j.c++; if (v === j.n) { ctx.jogo = null; return "🎉 Acertou em " + j.c + " tentativa(s)!"; }
    return v < j.n ? "⬆️ Maior!" : "⬇️ Menor!";
  }
  if (j.t === "quiz") {
    const k = "abc".indexOf(rawClean[0]); if (k < 0 || rawClean.length > 2) return "Responda com a, b ou c (ou `sair`).";
    const q = QUIZ[j.i], ok = k === q[2]; if (ok) j.pts++;
    const fb = ok ? "✅ Certo!" : "❌ Errado. Era: " + q[1][q[2]];
    if (++j.i >= QUIZ.length) { ctx.jogo = null; return fb + "\n\n🏁 Fim! " + j.pts + "/" + QUIZ.length + " pontos."; }
    return fb + "\n\n" + perg(j.i);
  }
  return null;
}

/* ---------- criar apps/jogos/telas ---------- */
const H = (titulo, css, corpo) => "<!DOCTYPE html><html lang=\"pt-BR\"><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" + titulo + "</title><style>body{font-family:Arial;background:#10111a;color:#fff;text-align:center}button{border:0;border-radius:10px;background:#7864ed;color:#fff}" + css + "</style>" + corpo + "</html>";
const TEMPLATES = {
  velha: ["jogo-da-velha.html", H("Jogo da Velha", "#t{display:grid;grid-template-columns:repeat(3,90px);gap:6px;justify-content:center;margin:20px}#t button{height:90px;font-size:40px}", "<h2>Jogo da Velha</h2><p id=m></p><div id=t></div><button onclick=novo() style=padding:10px>Reiniciar</button><script>let b,fim;const L=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];function v(b){for(const[a,c,d]of L)if(b[a]&&b[a]==b[c]&&b[a]==b[d])return b[a];return b.includes('')?null:'E'}function mm(b,p){const r=v(b);if(r)return{s:r=='O'?1:r=='X'?-1:0};let best=null;for(let i=0;i<9;i++)if(!b[i]){b[i]=p;const s=mm(b,p=='O'?'X':'O').s;b[i]='';if(!best||(p=='O'?s>best.s:s<best.s))best={s,i}}return best}function desenha(){t.innerHTML='';b.forEach((x,i)=>{const e=document.createElement('button');e.textContent=x;e.onclick=()=>jogar(i);t.append(e)})}function jogar(i){if(fim||b[i])return;b[i]='X';let r=v(b);if(!r){b[mm(b,'O').i]='O';r=v(b)}desenha();if(r){fim=1;m.textContent=r=='E'?'Empate!':r=='X'?'Você ganhou!':'Eu ganhei!'}}function novo(){b=Array(9).fill('');fim=0;m.textContent='Sua vez (X)';desenha()}novo()</script>")],
  calculadora: ["calculadora.html", H("Calculadora", "#c{width:280px;margin:30px auto}#d{width:100%;font-size:28px;text-align:right;padding:12px;box-sizing:border-box;border-radius:10px;border:0}#g{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px}#g button{padding:16px;font-size:20px}", "<div id=c><input id=d readonly><div id=g></div></div><script>function calc(s){if(!/^[0-9.+\\-*/() ]+$/.test(s))throw 1;let p=0,t=s.match(/\\d+(?:\\.\\d+)?|[()+\\-*/]/g)||[];const pk=()=>t[p],tk=()=>t[p++];function pr(){const x=tk();if(x=='('){const v=ad();if(tk()!=')')throw 1;return v}return Number(x)}function un(){return pk()=='-'?(tk(),-un()):pr()}function ml(){let v=un();while(pk()=='*'||pk()=='/'){const o=tk(),r=un();if(o=='/'&&r==0)throw 1;v=o=='*'?v*r:v/r}return v}function ad(){let v=ml();while(pk()=='+'||pk()=='-'){const o=tk(),r=ml();v=o=='+'?v+r:v-r}return v}const res=ad();if(p!=t.length||!isFinite(res))throw 1;return Number(res.toPrecision(10))}'789/456*123-0.C+='.split('').forEach(k=>{const b=document.createElement('button');b.textContent=k;b.onclick=()=>{if(k=='C')d.value='';else if(k=='=')try{d.value=calc(d.value)}catch{d.value='Erro'}else d.value+=k};g.append(b)})</script>")],
  tarefas: ["tarefas.html", H("Tarefas", "body{max-width:420px;margin:20px auto;text-align:left;padding:0 12px}input{width:65%;padding:10px;border-radius:8px;border:0}button{padding:10px}li{margin:8px 0}.f{text-decoration:line-through;opacity:.5}", "<h2>Minhas tarefas</h2><input id=i placeholder='Nova tarefa'> <button onclick=add()>Adicionar</button><p style=font-size:12px>Toque = feita • Toque duplo = apagar</p><ul id=l></ul><script>let T=[];try{T=JSON.parse(localStorage.getItem('t')||'[]')}catch{}function r(){l.innerHTML='';T.forEach((x,n)=>{const e=document.createElement('li');e.textContent=x.t;if(x.f)e.className='f';e.onclick=()=>{x.f=!x.f;s()};e.ondblclick=()=>{T.splice(n,1);s()};l.append(e)})}function s(){try{localStorage.setItem('t',JSON.stringify(T))}catch{}r()}function add(){if(i.value.trim()){T.push({t:i.value.trim(),f:0});i.value='';s()}}r()</script>")],
  adivinhacao: ["adivinhe-o-numero.html", H("Adivinhe", "body{margin-top:40px}input,button{padding:12px;font-size:18px;border-radius:8px;border:0}", "<h2>Adivinhe o número (1 a 100)</h2><input id=n type=number> <button onclick=t()>Chutar</button><p id=m></p><script>let s=Math.ceil(Math.random()*100),c=0;function t(){const v=+n.value;c++;m.textContent=v==s?'Acertou em '+c+' tentativas! 🎉':v<s?'Maior ⬆️':'Menor ⬇️';if(v==s){s=Math.ceil(Math.random()*100);c=0}}</script>")],
  cobrinha: ["cobrinha.html", H("Jogo da Cobrinha", "body{margin:0;padding:18px;display:flex;flex-direction:column;align-items:center;gap:10px}canvas{width:min(90vw,360px);height:auto;background:#090b12;border:2px solid #7864ed;border-radius:12px;touch-action:none}.controles{display:grid;grid-template-columns:repeat(3,58px);gap:6px}.controles button{height:48px;font-size:20px}button{padding:10px 16px;font-size:16px}", "<h2>🐍 Jogo da Cobrinha</h2><p id=placar>Pontos: 0</p><canvas id=tabuleiro width=300 height=300></canvas><div class=controles><span></span><button onclick=dir(0,-1)>↑</button><span></span><button onclick=dir(-1,0)>←</button><button onclick=dir(0,1)>↓</button><button onclick=dir(1,0)>→</button></div><button onclick=novo()>Reiniciar</button><p id=estado>Use as setas ou os botões.</p><script>const cv=document.getElementById('tabuleiro'),cx=cv.getContext('2d'),placar=document.getElementById('placar'),estado=document.getElementById('estado'),N=15,T=20;let cobra,dx,dy,comida,pontos,fim,timer;function sorteia(){let p;do{p={x:Math.floor(Math.random()*N),y:Math.floor(Math.random()*N)}}while(cobra.some(c=>c.x===p.x&&c.y===p.y));return p}function dir(x,y){if(x!==-dx||y!==-dy){dx=x;dy=y}}function desenha(){cx.fillStyle='#090b12';cx.fillRect(0,0,300,300);cx.fillStyle='#55d98b';cobra.forEach(p=>cx.fillRect(p.x*T+1,p.y*T+1,T-2,T-2));cx.fillStyle='#ff6b6b';cx.fillRect(comida.x*T+2,comida.y*T+2,T-4,T-4)}function passo(){if(fim)return;const h={x:cobra[0].x+dx,y:cobra[0].y+dy};if(h.x<0||h.x>=N||h.y<0||h.y>=N||cobra.some((p,i)=>i>0&&p.x===h.x&&p.y===h.y)){fim=true;estado.textContent='Fim de jogo! Toque em Reiniciar.';clearInterval(timer);return}cobra.unshift(h);if(h.x===comida.x&&h.y===comida.y){pontos++;placar.textContent='Pontos: '+pontos;comida=sorteia()}else cobra.pop();desenha()}function novo(){clearInterval(timer);cobra=[{x:7,y:7},{x:6,y:7},{x:5,y:7}];dx=1;dy=0;pontos=0;fim=false;comida=sorteia();placar.textContent='Pontos: 0';estado.textContent='Use as setas ou os botões.';desenha();timer=setInterval(passo,140)}document.addEventListener('keydown',e=>{if(e.key==='ArrowUp')dir(0,-1);if(e.key==='ArrowDown')dir(0,1);if(e.key==='ArrowLeft')dir(-1,0);if(e.key==='ArrowRight')dir(1,0)});novo();</script>")],
  pagina: ["meu-site.html", H("Meu site", "header{padding:60px 20px;background:linear-gradient(#5141a0,#10111a)}button{padding:14px 22px;font-size:16px}section{padding:24px 20px;max-width:600px;margin:auto}", "<header><h1>Meu site</h1><p>Uma frase que explica o que você faz.</p><button onclick=\"alert('Olá!')\">Começar</button></header><section><h2>Sobre</h2><p>Escreva aqui sobre você ou seu projeto.</p></section>")]
};
function criar(p) {
  const k = has(p, /cobra|cobrinha|snake/) ? "cobrinha" : has(p, /velha/) ? "velha" : has(p, /calculadora/) ? "calculadora" : has(p, /tarefa|todo|lista/) ? "tarefas" : has(p, /adivinh|numero/) ? "adivinhacao" : has(p, /site|pagina|tela|landing/) ? "pagina" : null;
  if (!k) return "Sei montar prontos: jogo da velha, calculadora, lista de tarefas, adivinhe o número, pomodoro, bloco de notas, controle de gastos e cobrinha (ou use `/app tema`)!";
  const [nome, cod] = TEMPLATES[k];
  return "Aqui está o arquivo " + nome + ". Cole num arquivo com esse nome e abra no navegador (ou teste aqui com `/preview`!):\n\n" + wrapCodeFence(cod, "html");
}

const PASSOS = [
  ["index.html: a tela do chat (campo, botão e área de mensagens)", "Crie um input, um botão e uma div. Ao clicar, pegue o texto, mostre na div e chame uma função responder(texto).\n\n" + BT + "html\n<div id=\"chat\"></div>\n<input id=\"i\"><button id=\"b\">Enviar</button>\n<script>\nb.onclick = () => {\n  chat.innerHTML += \"<p>\" + i.value + \"</p>\";\n  i.value = \"\";\n};\n</script>\n" + BT],
  ["brain.js: o cérebro (regras e intenção)", "Crie normalize(texto) (minúsculas, sem acento), uma lista de regras {padrão, resposta} e think(msg), que devolve a resposta da primeira regra que bater ou null.\n\n" + BT + "js\nconst regras = [{ p: /oi|ola/, r: \"Olá!\" }];\nexport const think = m => (regras.find(x => x.p.test(m)) || {}).r || null;\n" + BT],
  ["Memória: guardar o que ela aprende", "Use localStorage.setItem com JSON.stringify e carregue com JSON.parse dentro de try/catch."],
  ["saber.js: pesquisar e resumir", "Faça fetch no Bing/Yahoo/Wikipédia e escolha as frases mais relevantes."],
  ["arquivos.js: pastas", "Salve objetos {nome, pasta, texto} numa lista no IndexedDB/localStorage."],
  ["mente.js: contexto", "Guarde o último texto e o último assunto para continuações naturais."],
  ["Evoluir", "Use BM25 + Rede Neural + Gerenciador de Diálogo (DST) + Auto-Evolução ADM para manter fluxos completos."]
];
const GUIA = "🤖 Como fazer uma IA do zero:\n\n" + PASSOS.map((x, i) => (i + 1) + ") " + x[0]).join("\n") + "\n\nDiga “passo 1” (ou só o número) para ver o código.";

/* ---------- programação ---------- */
const LING = { javascript: "JavaScript", js: "JavaScript", python: "Python", html: "HTML", css: "CSS", sql: "SQL" };
const ROTEIRO = "🗺️ Roteiro: 1) variáveis, 2) condicionais, 3) loops, 4) funções, 5) arrays/objetos, 6) DOM, 7) fetch/API, 8) projeto prático.";

const FRACA = new Set("for let var if map get post py ui def then this select join click clique evento eventos cores estilo lista listas jogo jogos game app aplicativo interface teste testes testar bug bugs dict tag tags estrutura scope push pull se senao repeticao laco classe objeto modulo modulos variavel funcao erro erros memoria salvar dados site pagina".split(" "));

function achaTopico(p) {
  const temCtxProg = /\b(programacao|codigo|codigos|codar|javascript|js|python|html|css|sql|node|react|em js|em python|o que e|como usar|como fazer|exemplo de|me explica|aprender)\b/.test(p);
  const temLing = /\b(javascript|js|python|html|css|sql|react|node|dom|async|await|regex|closure|recursao|api|fetch|git|github|localstorage)\b/.test(p);
  if (!temCtxProg && !temLing) return null;

  let best = null, sc = 0;
  KB.forEach((e, i) => {
    let s = 0;
    for (const k of e[0].split("|")) if (p.includes(" " + k + " ")) s += FRACA.has(k) ? 0.5 : k.length > 3 ? 2 : 1;
    if (s > sc) { sc = s; best = i; }
  });
  return (sc >= 2 || (sc >= 1.5 && temLing)) ? best : null;
}

const ACAO_TELA = /\b(cliquei|clique|cliquem|clicar|clica|cliquei nisso|toquei|toca|tocar|apertei|aperta|apertar|botao|menu|aba|tela|opcao|entra nele|entra no site|veja os modulos|quantos modulos|repetindo|repetir)\b/;
function topico(i, p) {
  const [, b, ex, av] = KB[i], fundo = has(p, /avancad|profund|detalhad|completo/);
  ctx.ultimo = { t: "prog", i };
  const tituloBruto = KB[i][0].split("|")[0];
  const assunto = tituloBruto.charAt(0).toUpperCase() + tituloBruto.slice(1);
  ctx.assuntos = (ctx.assuntos || []).filter(a => a !== assunto);
  ctx.assuntos.push(assunto); ctx.assuntos = ctx.assuntos.slice(-15); persist();
  return b + "\n\n" + wrapCodeFence(ex, i === 17 ? "python" : "js") + (fundo ? "\n\n" + av : "\n\nDiga “mais” para o nível avançado ou “outro exemplo”.");
}
function seguimento(p, w) {
  const u = ctx.ultimo; if (!u) return null;
  if (u.t === "guia") {
    const n = (w.match(/^(?:passo\s*)?(\d)$/) || w.match(/^passo (\d)/) || [])[1];
    if (n && PASSOS[n - 1]) return "📌 Passo " + n + " — " + PASSOS[n - 1][0] + "\n\n" + PASSOS[n - 1][1];
    if (has(p, /^ ?(detalh\w*|mais|explica\w*|continue|sim|quero|pode) ?$/)) return "Qual passo? Diga “passo 1” até “passo 7”.";
  }
  if (u.t === "prog" && KB[u.i]) {
    if (has(p, /^ ?(mais|avancado|avancada|aprofunda|aprofundar|detalhe|detalhes|detalhar|explica melhor|continue|continua|e mais|sim|quero) ?$/)) return KB[u.i][3];
    if (has(p, /^ ?(exemplo|outro exemplo|mostra|mostre|codigo|me mostra) ?$/)) return wrapCodeFence(KB[u.i][2], "js");
  }
  return null;
}
function ajudaProg() {
  ctx.esperando = "prog"; persist();
  return "Claro! Me diga o que você quer:\n• aprender um assunto (ex.: “o que é função?” ou “termux”)\n• executar um script JS (`/executar ...`)\n• criar um app completo (`/app pomodoro`)";
}

function falouDeMotoRecentemente(opts) {
  const h = Array.isArray(opts?.history) ? opts.history : [];
  for (let i = h.length - 1; i >= Math.max(0, h.length - 8); i--) {
    const txt = normSimples(h[i]?.text || "");
    if (/\bcarro\b/.test(txt)) return false;
    if (/\bmoto\b/.test(txt)) return true;
  }
  return false;
}

function acabouDeVerMenuJogos(opts) {
  const h = Array.isArray(opts?.history) ? opts.history : [];
  for (let i = h.length - 1; i >= Math.max(0, h.length - 3); i--) {
    const m = h[i];
    if (m && m.type !== "user" && /Escolha um jogo:|Para sair:\s*sair/i.test(String(m.text || ""))) {
      return true;
    }
  }
  return false;
}

/* ---------- principal ---------- */
function responder(msg, opts = {}) {
  const raw = String(msg || "").trim();
  const cp = comandoPasta(raw); if (cp) return { texto: cp, origem: "📂 pastas" };
  const mv = raw.match(/^\/palavra\s+(\S+)\s*=\s*(.+)$/i);
  if (mv) {
    const k = normSimples(mv[1]);
    if (!k || PROIBIDAS.has(k)) return { texto: "Palavra inválida para vocabulário.", origem: "📚 vocabulário" };
    ctx.vocab[k] = prep(mv[2]).trim().slice(0, 80); persist();
    return { texto: "📚 Aprendi: “" + k + "” = “" + ctx.vocab[k] + "”.", origem: "📚 vocabulário" };
  }
  if (/^\/palavras$/i.test(raw)) return { texto: "📚 Sei " + (Object.keys(VOCAB).length + Object.keys(ctx.vocab).length) + " gírias/abreviações e " + lexico().size + " palavras.", origem: "📚 vocabulário" };
  if (raw.length > 450) return null;
  const p = prep(raw), w = p.trim();

  if (ctx.jogo) { const r = jogar(w, raw); if (r) return { texto: r, origem: "🎮 jogo" }; }

  if (ctx.esperando === "jogo" || acabouDeVerMenuJogos(opts)) {
    const rawClean = normSimples(raw).replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
    if (/^(sair|parar|desistir|chega|nao quero|nao vou jogar|cancela|cancelar)$/.test(rawClean) || /^(sair|parar|desistir|chega|nao quero)$/.test(w)) {
      ctx.esperando = null; persist();
      return { texto: "Certo, saí do menu de jogos! O que você quer fazer agora?", origem: "🎮 jogos" };
    }
    if (/^(?:jogar\s+)?(?:jogo da )?(?:cobra|cobrinha|snake)$/.test(rawClean)) { ctx.esperando = null; persist(); return { texto: criar("criar jogo da cobrinha"), origem: "🐍 cobrinha" }; }
    if (/^(?:jogar\s+)?(forca|jogo da velha|velha|adivinhe(?:\s+(?:o|um)\s+numero)?|quiz)$/.test(rawClean)) {
      return { texto: iniciar(" " + rawClean + " "), origem: "🎮 jogos" };
    }
    ctx.esperando = null; persist();
  }

  if (has(p, / (mudar|mude|muda|trocar|troque|troca) (?:de )?assunto /)) return null;

  if (has(p, /^ ?(?:apagar|excluir|deletar) (?:o |um )?(?:arquivo|arquivos|codigo|codigos) ?$/)) {
    return { texto: "🗑️ Para apagar um arquivo salvo, veja o nome exato com `/arquivos` e digite **`/apagar nome_do_arquivo`**.", origem: "📁 arquivos" };
  }

  if (ctx.texto && has(p, /\b(entra nele|entra no site|quantos modulos|quais modulos|veja os modulos|lista os modulos|modulos tem)\b/)) {
    return { texto: inspecionarModulosNoCodigo(ctx.texto, ctx.nome), origem: "📦 análise de módulos" };
  }

  const sg = seguimento(p, w); if (sg) return { texto: sg, origem: "🧠 lembrei do assunto" };

  const ehComoCriar = /^ ?como\b/.test(w) || has(p, / (como posso|como criar|como fazer|como desenvolver|aprender a criar) /);
  const criarV = has(p, / (cria|crie|criar|faz|faca|fazer|monta|monte|gera|gere|programa|programe|constroi) /);
  if (criarV && !ehComoCriar && has(p, / (jogo|jogos|app|aplicativo|tela|site|pagina|calculadora|tarefas|lista de tarefas|landing) /)) return { texto: criar(p), origem: "🛠️ criador de apps" };

  const ehCobrinha = /\b(?:jogo da )?(?:cobra|cobrinha|snake)\b/i.test(raw);
  if (ehCobrinha) return { texto: criar("criar jogo da cobrinha"), origem: "🐍 cobrinha" };
  const ehForcaReal = /\bforca\b/i.test(raw) && !/força/i.test(raw);
  const ehVelhaReal = /\bjogo da velha\b/i.test(raw) || /^(?:jogar\s+)?velha$/i.test(w);
  const ehRejeicaoOuDuvida = has(p, / (fora|lixo|longe|nada|nem|nao|o que|qual|como|porque|sem|minha|meu|essa|esse|coisa|roupa|casa|gente) /);
  const querJogar = has(p, / (jogar|joguinho|brincar) /) || /^(?:vamos|bora|quero)\s+jogo$/.test(w);
  const nomeJogoExplicito = (ehForcaReal && w.split(" ").length <= 3) || ehVelhaReal || (/^(?:jogar\s+)?(?:quiz|adivinhe(?:\s+o\s+numero)?)$/.test(w));
  if ((querJogar || nomeJogoExplicito) && !criarV && !ehRejeicaoOuDuvida) return { texto: iniciar(p), origem: "🎮 jogos" };

  if (criarV && has(p, / (ia|inteligencia artificial|chatbot|bot) /)) return { texto: (ctx.ultimo = { t: "guia" }, persist(), GUIA), origem: "🤖 guia" };
  if (has(p, /(como|onde) (comeco|comecar|faco|fazer).*(ia|chatbot)/)) return { texto: (ctx.ultimo = { t: "guia" }, persist(), GUIA), origem: "🤖 guia" };

  const m = p.match(/ (?:escreve|escreva|redija|faz|faca|crie|cria) (?:um |uma )?(?:texto|redacao|artigo|resumo) (?:sobre|de|do|da) (.+)/);
  if (m && !has(p, / (livro|filme|serie|historia|conto|desenho|novela|anime) /)) return { pesquisa: m[1].trim(), fundo: true };

  if (has(p, / (exclu\w*|apag\w*|deleta\w*) /) && has(p, / (isso|esse texto|esse arquivo|ele|este) /)) {
    if (!ctx.nome) return { texto: "Não tenho nenhum arquivo recente guardado pra apagar.", origem: "📂 arquivos" };
    return { apagar: ctx.nome };
  }

  if ((has(p, / (manda|mande|envia|reenvia|repete|coloca|copia|copiar|da|me da) /) && has(p, / (codigo|codigos|texto|arquivo) /) && !has(p, / (cria|crie|faz|faca|novo|outro) /)) ||
      (has(p, / (manda|mande|envia|reenvia|repete|coloca) /) && has(p, / (isso|ele) /) && has(p, / (de novo|novamente|outra vez|ai|aqui|inteiro|completo) /))) {
    if (!ctx.texto) return { texto: "Não tenho nenhum texto ou código guardado agora. 📎", origem: "🧠 contexto" };
    return { texto: formatarCodigoParaCopiar(ctx.texto), origem: "📄 cópia completa" };
  }

  if (ctx.ultimoMidia && (!ctx.texto) && has(p, / (esse|essa|esses|essas|este|nesse|nessa) /) && has(p, / (filme|video|cena|imagem|foto|pessoa|objeto|lugar) /)) {
    return { texto: ctx.ultimoMidia.tipo === "video" ? "Nesse vídeo analisei duração, resolução, cores e textos visíveis nos quadros." : "Nessa imagem analisei dimensões, cores e procurei texto escrito.", origem: "🧠 contexto" };
  }

  const mSubst = p.match(/ (?:esse|este|essa|esta) ([a-z]{3,}) /);
  const outroAssunto = mSubst && !/^(texto|textos|codigo|codigos|arquivo|arquivos|print|foto|imagem|bloco|trecho|site|app|script)$/.test(mSubst[1]);
  const pedeExplicitoArq = has(p, / (texto|textos|codigo|codigos|arquivo|arquivos|imagem|foto|print|cadeia) /);
  const PEDIDO_TEXTO_BARE = /^ ?(?:me\s+)?(explic\w*|resum\w*|revis\w*|analis\w*|conserta\w*|arruma\w*|o que (e|faz|fazem|esta escrito) (isso|aqui)|cadeia de codigos?)(\s+(isso|esse texto|esse codigo|esses codigos|o codigo|os codigos|o texto|essa imagem|essa foto))? ?$/;
  const REF_ARQUIVO = / (esse|este|isso|aqui|texto|textos|codigo|codigos|arquivo|arquivos|imagem|foto|print|cadeia) /;
  const ACAO_ARQUIVO = /(o que e|o que faz|faz o que|fazem o que|o que fazem|para que serve|pra que serve|como funciona|explica|explique|resum|erro|problema|entend|leia|le |analis|revis|conserta|arruma|escrito|diz|cadeia|copiar|usar)/;

  if (!opts?.alvo && !outroAssunto && (PEDIDO_TEXTO_BARE.test(p) || (has(p, REF_ARQUIVO) && has(p, ACAO_ARQUIVO))) && (pedeExplicitoArq || ctx.ultimo?.t === "texto")) {
    if (ctx.texto) return { texto: sobreTexto(p), origem: "📖 leitura do seu arquivo" };
    if (ctx.ultimoMidia) return { texto: "Na última mídia (“" + ctx.ultimoMidia.nome + "”) não encontrei texto legível.", origem: "🧠 contexto" };
    if (ctx.tema) return { pesquisa: ctx.tema, fundo: true };
    return { texto: "Cole o texto/código aqui ou diga o assunto que você quer que eu explique.", origem: "🧠 contexto" };
  }

  const temPronomeTema = has(p, / (isso|isto|disso|dele|dela|deles|delas|nisso|aquilo|ele|ela|eles|elas) /) ||
    has(p, / (?:esse|essa|esses|essas) (?:tema|assunto|coisa|animal|planta|lugar|pessoa|bicho|comida|filme|anime|serie|jogo) /);
  if (!opts?.alvo && ctx.tema && ctx.ultimo?.t === "tema" && temPronomeTema && (pergunta(raw) || has(p, / (faz|fazem|serve|servem|significa|come|sobrevive|vive|mora) /))) {
    const PR = new Set("essa essas esse esses isso isto disso dele dela deles delas nisso aquilo ele ela eles elas faz fazem fazer serve servem o que e sao por para qual quais como me explica bom boa ruim legal presta melhor pior serio verdade certo errado atualizado".split(" "));
    const seen = new Set(prep(ctx.tema).split(" ")), novo = p.trim().split(" ").filter(x => !PR.has(x) && !seen.has(x) && x.length > 2);
    if (novo.length) return { pesquisa: ctx.tema + " " + novo.join(" "), fundo: true };
  }

  if (has(p, /(o que (a gente |nos |voce )?(falou|falamos|conversou|conversamos|vimos)|do que falamos)/)) {
    if (!ctx.assuntos.length && !ctx.texto) return null;
    return { texto: (ctx.assuntos.length ? "🧠 Falamos neste chat de:\n• " + ctx.assuntos.join("\n• ") : "Ainda não falamos sobre código neste chat.") + (ctx.texto ? "\n\nArquivo guardado: “" + ctx.nome + "”." : ""), origem: "🧠 memória" };
  }

  for (const [k, r] of ERROS) if (new RegExp(k, "i").test(raw)) return { texto: "🛠️ " + r, origem: "🐛 erros comuns" };

  const rb = p.match(/ resum\w* (?:de |do |da )?(?:um |uma |o |a )?(livro|filme|serie|historia|conto|desenho|novela|anime) (?:de |do |da |chamado |chamada )?(.+)/);
  if (rb) { lembrarTema(rb[2].trim()); return { pesquisa: rb[2].trim() + " sinopse", fundo: true }; }

  if (has(p, / (noticia|noticias|manchete|manchetes|ultimas novidades|novidades de hoje|novidades do brasil|novidades do mundo|acontecendo no mundo|acontecendo no brasil|acontecendo hoje) /) &&
      !has(p, / (minha|meu|contar|boa|ruim|serie|filme|anime|jogo|iphone|celular|app) /)) {
    ctx.tema = "noticias";
    const temaNoticia = p
      .replace(/\b(quais|qual|sao|as|os|a|o|de|do|da|dos|das|sobre|ultimas|ultima|noticias?|manchetes?|novidades|hoje|agora|no|na|mundo|brasil|acontecendo|me|fala|conta|mostra)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (temaNoticia.length >= 3) {
      return { noticias: true, q: "noticias " + temaNoticia + " hoje" };
    }
    return { noticias: true, q: has(p, / brasil /) ? "ultimas noticias do brasil hoje" : "ultimas noticias do mundo hoje" };
  }

  const ti = ACAO_TELA.test(p) ? null : achaTopico(p);
  if (ti !== null) return { texto: topico(ti, p), origem: "💻 programação" };
  const lg = Object.keys(LING).find(l => w === l);
  if (lg) return { texto: "📘 " + LING[lg] + "\n\n" + ROTEIRO, origem: "💻 programação" };
  if (has(p, /(programa|codigo|codar|codificar|desenvolv)/) && has(p, /(ajud|ensin|aprend|duvida|como|quero|preciso)/)) return { texto: ajudaProg(), origem: "💻 programação" };

  const cap = p.match(/^ (?:voce )?(?:sabe|consegue|pode|poderia|sabe me) (.+)/);
  if (cap && !has(p, / (horas|hora) /)) {
    const x = cap[1].trim();
    if (has(p, / (programar|codigo|codar|jogar|resumir|pesquisar|escrever|criar|calcular|ler|traduzir|rir) /) && !has(p, / (quadro|desenho|musica|carro|cozinhar|dancar|cantar) /)) {
      if (/\brir\b/.test(x)) return { texto: "Haha claro! Manda `piada` ou `/humor`.", origem: "😄 humor" };
      return { texto: "Sim! Sei programar, Termux, buscar no YouTube/GitHub/músicas, criar apps (`/app`), rodar scripts (`/executar`), jogar, resumir, revisar e pesquisar.", origem: "🧠 minhas habilidades" };
    }
    const tmCap = tema(x) || x;
    if (tmCap.length >= 2 && pergunta(raw)) { lembrarTema(tmCap); return { pesquisa: tmCap, fundo: true }; }
  }

  if (pergunta(raw) && !has(p, / (voce|horas|hora|dia|data|ano|mes|bach|meu nome|seu nome|assunto|digo|disse|falei|mandei|mandar|mando|poderia|podia|deveria|entende|entendeu|entendi|pergunto|perguntando|esqueceu|esqueci|lembra|lembro|certo|errado|erros|respondeu|zoeira|falhas|verifica|fofocas|chega|diga|diz|escrevi|resumiu|flertando|dialogo|dialogos|legal|gostei|resolva|analisa|analiza|localizacao|nele|nela|guarda|memoria|cola|ganho) /)) {
    const tm = tema(raw);
    if (tm.length >= 2) {
      let queryPesquisa = raw;
      if (/\b(pneu|carburador)\b/.test(p) && !/\b(carro|moto|bicicleta|bike)\b/.test(p) && falouDeMotoRecentemente(opts)) {
        queryPesquisa = raw + " de moto";
      }
      lembrarTema(tm);
      return { pesquisa: queryPesquisa, fundo: true };
    }
  }

  if (ctx.esperando === "prog") { ctx.esperando = null; if (w.split(" ").length <= 3 && w.length > 3) return { pesquisa: w + " programação", fundo: false }; }
  return null;
}

const SMALL = /\b(?:tudo bem|como vai|como voce|e voce|bom dia|boa tarde|boa noite|voce esta|voce e|que bom|tudo certo|vamos falar sobre|falar sobre o que|nao foi isso|travou foi|sabe rir|velho do ceu|conversa comigo|opa o que|oxe o que|entende o que|eu falo de|nao mandei|como assim|porque nao|eu que pergunto|to te perguntando|consciencia|fazendo pesquisa|nao entendeu|nao entende|acertei|que humor ruim|melhore|sentiu o que|blz o que|jogar voce fora|vai ficar repetindo|dormi bem|e isso e bom|isso e bom|e bom|serio mesmo|ta bem|ta bravo|ta brava|aconteceu algo|que pergunta|q pergunta|e agora|nao e|ne|esqueceu foi|seja certo|vc lembra|voce lembra|lembra quem eu sou|sabe quem e eu|ta errad[oa]|ta errando|ta erra|posso desabafar|o que eu faco|oque eu faco|o que voce acha|voce gosta|voce prefere|tudo bem ai|como foi la|vai ficar tudo bem|sair adm|obgd|entendi so isso|so isso|e quando chega|quando chega|tabom|ta bom|sei sei|faltou foi tudo|bem ate|meu dia esta bem|sabe gerar fofocas|aaaaa+h+|me diga|mas ja escrevi|ja escrevi|so resumiu|flertando|pesquise|procure|certo procure|poderia mandar|posso mandar|dialogo bom|conversa boa|mudar de assunto|mude de assunto|em que ano estamos|ta respondendo|sim mas falei|nao foi isso que eu disse|resolva|analiza|analisa|ela nao sabe|me mostre os precos|pod e bom|deveria ter em casa|geladeira em casa|mostra a localizacao|onde fica isso|volta no assunto|e depois|tem outro|fez a pesquisa|o que voce pode fazer|quais pesquisas? voce faz|guarda na memoria|cola la|vc pode colar la|o que eu ganho com isso)\b/;

const BLOQUEIO_PESQUISA_CONV = /\b(pergunto|perguntando|digo|disse|falei|mandei|mandar|mando|poderia|podia|deveria|entende|entendeu|entendi|pesquisando|fazendo pesquisa|queria que|falasse|dialogo|dialogos|testar|esqueceu|esqueci|lembra|lembro|respondeu|desabafar|sentindo|triste|cansado|ansioso|mandado embora|demitido|faco agora|adm|rizik|repetindo|repete|fofocas|chega|diga|escrevi|resumiu|flertando|erros|legal|gostei|aprofunde|aprofundar|assunto|resolva|analisa|analiza|localizacao|nele|nela|guarda na memoria|cola la|ganho com isso)\b/;

const PALAVRAS_CONVERSA_SEM_TEMA = new Set(
  "a o as os um uma e eh de do da em no na por para com sem que se isso isto aquilo ele ela eles elas esse essa este esta bom boa ruim legal serio verdade certo errado erros agora sim nao nah tudo nada aqui ali ne oxe uai ue cara mano vei po vc voce eu meu minha seu sua foi era sou esqueceu esqueci lembra lembro sabia disse falou respondeu perguntando pergunto seja verifica falhas zoeira assim la ai aqui hoje ontem amanha entendi chega chegando so me diga diz escrevi resumiu sair faco poderia podia deveria mandar mando gostei aprofunde aprofundar assunto resolva analisa analiza precos localizacao nele nela guarda memoria cola ganho".split(" ")
);

const pergunta = t => {
  const p = prep(t);
  const palavras = p.trim().split(" ").filter(Boolean);
  if (has(p, SMALL)) return false;
  if (has(p, BLOQUEIO_PESQUISA_CONV)) return false;
  if (has(p, / (?:voce|bach) /) && has(p, / (?:faz|fazer|pode|consegue|sabe|pesquisa|pesquisas|criou|funciona|lembra) /)) return false;
  if (has(p, / (eu|comigo|mim|voce|vc|nos|gente) /) && !has(p, / (baixar|instalar|celular|pc|computador|jogo|app|fazer|receita|corpo|velocidade|luz|atravesse) /)) return false;

  if (has(p, /^ ?(o que (?:e|sao|foi|significa|fazer|aconteceu|acontece|causa|provoca)|quem (?:e|foi|sao|ganhou|venceu|criou|inventou|descobriu|escreveu|canta|atua|joga)|quais (?:sao|os|as|melhores|piores)|qual (?:e|a|o|foi|sao|melhor|pior|maior|menor|diferenca|velocidade)|quantos|quantas|quanto (?:custa|vale|mede|pesa|tempo|fica|leva)|onde (?:fica|esta|baixar|instalar|assistir|comprar|encontrar|mora|surgiu)|quando (?:foi|sera|aconteceu|lanca|estreia|comecou|terminou|surgiu)|como (?:baixar|instalar|fazer|jogar|usar|criar|configurar|resolver|tirar|pegar|conseguir|cortar|ganhar|atualizar|formatar|desbloquear|tunar|arrumar|consertar|funciona|funcionam|surgiu|comecou|preparar|limpar|chegar|saber|carregar|deixar|colar|ficar|revisar)|por que|porque|para que serve|me explica|explique|explica|fale sobre|fala sobre|historia d[aeo]|receita d[aeo]|receitas d[aeo]|diferenca entre|melhores (?:jogos|filmes|series|animes|celulares|apps)|baixar |instalar |download |e possivel |tem como |da para |da pra )/)) {
    const termosReais = palavras.filter(w => w.length >= 2 && !PALAVRAS_CONVERSA_SEM_TEMA.has(w) && !/^(o|que|e|sao|foi|significa|quem|quais|qual|de|em|com|quantos|quantas|quanto|onde|fica|esta|quando|aconteceu|como|funciona|fazer|faco|posso|possivel|surgiu|por|porque|para|serve|me|explica|explique|fale|fala|sobre|historia|da|do|baixar|instalar)$/.test(w));
    return termosReais.length >= 1;
  }

  if (/\?\s*$/.test(String(t)) && palavras.length >= 2) {
    if (/^(?:entendi|sei|tabom|ta|aham|uhum|oxe|uai|ue|sera|serio|mesmo|vc|voce|e\s+quando|sabe\s+gerar|me\s+diga|quais\s+pesquisa|o\s+que\s+voce|oq\s+voce|sabe\s+quem)\b/.test(p.trim())) return false;
    const termosReais = palavras.filter(w => w.length >= 3 && !PALAVRAS_CONVERSA_SEM_TEMA.has(w));
    return termosReais.length >= 2;
  }
  return false;
};

const stats = () => ({ girias: Object.keys(VOCAB).length, lexBase: BASE_LEX.length, kbProg: KB.length, erros: ERROS.length, jogos: 4, modelosApps: Object.keys(TEMPLATES).length, pasta: ctx.pasta, tema: ctx.tema });
const jogando = () => !!ctx.jogo;
export const Mente = { jogando, responder, setTexto, setMidia, pasta, pergunta, tema, lembrarTema, limparTema, stats };
