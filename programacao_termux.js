/* BACH AI 7.6 — Programação Completa, Termux, Bash, Python, Node & Criador Autônomo de Apps */

const BT = String.fromCharCode(96).repeat(3);

const norm = s => String(s || "").slice(0, 400).toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9\s./-]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

const escHtml = s => String(s || "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#39;");

const GUIAS_TERMUX = [
  [/\b(comecar|instalar|basico|o que e|comandos|ajuda|tudo)\b.*\btermux\b|\btermux\b.*\b(comecar|basico|comandos|ajuda|tudo)\b|^\/?termux$/,
   "📱 **GUIA COMPLETO DE TERMUX (Android):**\n\n" +
   "**1. Primeira configuração (obrigatória):**\n" +
   BT + "bash\npkg update && pkg upgrade -y\ntermux-setup-storage\n" + BT + "\n\n" +
   "**2. Instalar ferramentas principais:**\n" +
   BT + "bash\npkg install git python nodejs nano curl wget openssh -y\n" + BT + "\n\n" +
   "**3. Comandos essenciais de pasta/arquivo:**\n" +
   "• `pwd` (onde estou) • `ls -la` (listar tudo)\n" +
   "• `cd pasta` (entrar) • `cd ..` (voltar) • `cd ~` (início)\n" +
   "• `mkdir projeto` (criar pasta) • `touch app.py` (criar arquivo)\n" +
   "• `nano app.py` (editar: Ctrl+O salva, Ctrl+X sai)\n\n" +
   "**4. Rodar um servidor web no celular:**\n" +
   BT + "bash\npython -m http.server 8080\n" + BT + "\n" +
   "Depois abra `http://localhost:8080` no navegador!"],

  [/\btermux\b.*\b(python|pip|flask|bot)\b|\bpython\b.*\btermux\b/,
   "🐍 **Python no Termux:**\n" + BT + "bash\npkg install python -y\npython --version\npip install --upgrade pip\n" + BT],

  [/\btermux\b.*\b(node|nodejs|npm|javascript|js|express)\b|\b(node|nodejs)\b.*\btermux\b/,
   "🟢 **Node.js no Termux:**\n" + BT + "bash\npkg install nodejs-lts -y\nnode -v && npm -v\n" + BT],

  [/\btermux\b.*\b(git|github|clonar|clone|push)\b/,
   "🌿 **Git e GitHub no Termux:**\n" + BT + "bash\npkg install git -y\ngit clone https://github.com/usuario/repositorio.git\n" + BT],

  [/\btermux\b.*\b(ssh|servidor|acesso remoto|tmux)\b/,
   "🔐 **SSH & `tmux` no Termux:**\n" + BT + "bash\npkg install openssh tmux -y\npasswd\nsshd\n" + BT],

  [/\b(script|criar script|fazer script)\b.*\b(sh|bash|linux|termux|automacao)\b|\b(chmod|shebang|bash)\b/,
   "📜 **Como criar e executar um Script `.sh` no Termux/Linux:**\n" + BT + "bash\nnano rodar.sh\nchmod +x rodar.sh\n./rodar.sh\n" + BT]
];

function gerarScriptTermuxPronto() {
  const sh = `#!/data/data/com.termux/files/usr/bin/bash
clear
echo "====================================="
echo "  🤖 PAINEL TERMUX - BACH AI"
echo "====================================="
echo "1) Atualizar pacotes (pkg update)"
echo "2) Ver espaço livre e sistema"
echo "3) Iniciar servidor web na porta 8080"
echo "4) Ver meu IP local"
echo "0) Sair"
read -p "Escolha uma opção: " op

case $op in
  1) pkg update && pkg upgrade -y ;;
  2) df -h && uname -a ;;
  3) echo "Abra http://localhost:8080" && python -m http.server 8080 ;;
  4) ifconfig 2>/dev/null || ip a ;;
  *) echo "Até mais!" ;;
esac`;

  return "📜 **Script `.sh` pronto para o Termux (`painel.sh`):**\n\n" + BT + "bash\n" + sh + "\n" + BT;
}

function montarHTML(titulo, css, body, script) {
  const safeTitulo = escHtml(String(titulo || "App").slice(0, 60));
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${safeTitulo}</title>
<style>
*{box-sizing:border-box;font-family:Arial,sans-serif}
body{margin:0;min-height:100vh;background:#0e1020;color:#f4f5ff;padding:18px;display:flex;flex-direction:column;align-items:center}
.card{width:100%;max-width:480px;background:rgba(255,255,255,.06);border:1px solid rgba(138,118,255,.35);border-radius:16px;padding:18px;box-shadow:0 10px 30px rgba(0,0,0,.35)}
h1{margin:0 0 12px;font-size:20px;color:#fff;text-align:center}
input,select,textarea{width:100%;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(0,0,0,.35);color:#fff;font-size:15px;margin-bottom:10px}
button{padding:10px 14px;border:0;border-radius:10px;background:linear-gradient(135deg,#8266ff,#e056fd);color:#fff;font-weight:bold;cursor:pointer}
button.sec{background:rgba(255,255,255,.12)}
${css}
</style>
</head>
<body>
${body}
<script>
${script}
<\/script>
</body>
</html>`;
}

function appPomodoro() {
  return montarHTML(
    "Timer Pomodoro",
    ".tempo{font-size:52px;font-weight:bold;text-align:center;margin:16px 0 6px;letter-spacing:2px}.aviso{min-height:20px;text-align:center;color:#7dff7a;font-size:13px;margin-bottom:10px}.row{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}",
    `<div class="card">
      <h1>⏱️ Timer Pomodoro</h1>
      <div class="tempo" id="t">25:00</div>
      <div class="aviso" id="msg"></div>
      <div class="row">
        <button onclick="iniciar()">▶ Iniciar</button>
        <button class="sec" onclick="pausar()">⏸ Pausar</button>
        <button class="sec" onclick="modo(25)">Foco 25m</button>
        <button class="sec" onclick="modo(5)">Pausa 5m</button>
      </div>
    </div>`,
    `let seg = 25 * 60, iv = null;
function desenha() {
  const m = String(Math.floor(seg / 60)).padStart(2, "0");
  const s = String(seg % 60).padStart(2, "0");
  document.getElementById("t").textContent = m + ":" + s;
}
function iniciar() {
  if (iv) return;
  document.getElementById("msg").textContent = "";
  iv = setInterval(() => {
    if (seg > 0) { seg--; desenha(); }
    else { pausar(); document.getElementById("msg").textContent = "⏰ Tempo concluído!"; }
  }, 1000);
}
function pausar() { clearInterval(iv); iv = null; }
function modo(min) { pausar(); seg = min * 60; document.getElementById("msg").textContent = ""; desenha(); }`
  );
}

function appNotas() {
  return montarHTML(
    "Bloco de Notas",
    ".item{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px;background:rgba(0,0,0,.28);border-radius:10px;margin-top:8px}.item span{flex:1;white-space:pre-wrap;overflow-wrap:anywhere}",
    `<div class="card">
      <h1>📝 Bloco de Notas</h1>
      <textarea id="txt" rows="3" placeholder="Escreva sua anotação..."></textarea>
      <button style="width:100%" onclick="add()">💾 Salvar Nota</button>
      <div id="lista"></div>
    </div>`,
    `let notas = [];
try {
  const p = JSON.parse(localStorage.getItem("app_notas_v1") || "[]");
  if (Array.isArray(p)) notas = p.filter(x => typeof x === "string");
} catch {}
function salvar() { try { localStorage.setItem("app_notas_v1", JSON.stringify(notas)); } catch {} }
function render() {
  const el = document.getElementById("lista"); el.innerHTML = "";
  notas.forEach((n, i) => {
    const d = document.createElement("div"); d.className = "item";
    const s = document.createElement("span"); s.textContent = n;
    const b = document.createElement("button"); b.className = "sec"; b.textContent = "🗑";
    b.onclick = () => { notas.splice(i, 1); salvar(); render(); };
    d.append(s, b); el.append(d);
  });
}
function add() {
  const i = document.getElementById("txt");
  if (!i.value.trim()) return;
  notas.unshift(i.value.trim()); i.value = ""; salvar(); render();
}
render();`
  );
}

function appFinancas() {
  return montarHTML(
    "Controle de Gastos",
    ".saldo{font-size:28px;font-weight:bold;text-align:center;margin:10px 0 14px}.row{display:flex;gap:8px;margin-bottom:10px}.item{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;background:rgba(0,0,0,.28);margin-top:6px}",
    `<div class="card">
      <h1>💰 Controle Financeiro</h1>
      <div class="saldo" id="saldo">R$ 0,00</div>
      <input id="desc" placeholder="Descrição (ex: Salário, Mercado)">
      <input id="val" type="number" step="0.01" placeholder="Valor (ex: 50)">
      <div class="row">
        <button style="flex:1" onclick="add(1)">+ Entrada</button>
        <button style="flex:1;background:#d63031" onclick="add(-1)">- Gasto</button>
      </div>
      <div id="lista"></div>
    </div>`,
    `let itens = [];
try {
  const p = JSON.parse(localStorage.getItem("app_fin_v1") || "[]");
  if (Array.isArray(p)) itens = p.filter(x => x && typeof x.d === "string" && Number.isFinite(x.v));
} catch {}
function salvar() { try { localStorage.setItem("app_fin_v1", JSON.stringify(itens)); } catch {} }
function fmt(v) { return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); }
function render() {
  const total = itens.reduce((a, b) => a + b.v, 0);
  const s = document.getElementById("saldo");
  s.textContent = fmt(total); s.style.color = total >= 0 ? "#2ecc71" : "#ff6b6b";
  const l = document.getElementById("lista"); l.innerHTML = "";
  itens.forEach((x, i) => {
    const d = document.createElement("div"); d.className = "item";
    const t = document.createElement("span"); t.textContent = x.d + " (" + fmt(x.v) + ")";
    const b = document.createElement("button"); b.className = "sec"; b.textContent = "✕";
    b.onclick = () => { itens.splice(i, 1); salvar(); render(); };
    d.append(t, b); l.append(d);
  });
}
function add(sinal) {
  const d = document.getElementById("desc"), v = document.getElementById("val");
  const num = Number(v.value);
  if (!d.value.trim() || !(num > 0)) return;
  itens.unshift({ d: d.value.trim().slice(0, 80), v: num * sinal });
  d.value = ""; v.value = ""; salvar(); render();
}
render();`
  );
}

function appCobrinha() {
  return montarHTML(
    "Jogo da Cobrinha",
    "canvas{background:#05060e;border:2px solid #8266ff;border-radius:12px;display:block;margin:10px auto}.ctrl{display:grid;grid-template-columns:repeat(3,56px);gap:6px;justify-content:center;margin-top:8px}.ctrl button{padding:12px;font-size:18px}",
    `<div class="card">
      <h1>🐍 Jogo da Cobrinha — Pontos: <span id="pts">0</span></h1>
      <canvas id="c" width="280" height="280"></canvas>
      <div class="ctrl">
        <span></span><button onclick="dir(0,-1)">⬆️</button><span></span>
        <button onclick="dir(-1,0)">⬅️</button><button onclick="dir(0,1)">⬇️</button><button onclick="dir(1,0)">➡️</button>
      </div>
    </div>`,
    `const cv = document.getElementById("c"), ctx = cv.getContext("2d"), T = 20, N = 14;
let cobra = [{x:7,y:7}], dx = 1, dy = 0, maca = {x:3,y:3}, pts = 0;
function dir(x, y) { if (dx !== -x || dy !== -y) { dx = x; dy = y; } }
window.addEventListener("keydown", e => {
  if (e.key === "ArrowUp") dir(0, -1);
  if (e.key === "ArrowDown") dir(0, 1);
  if (e.key === "ArrowLeft") dir(-1, 0);
  if (e.key === "ArrowRight") dir(1, 0);
});
setInterval(() => {
  const cab = { x: (cobra[0].x + dx + N) % N, y: (cobra[0].y + dy + N) % N };
  if (cobra.some(p => p.x === cab.x && p.y === cab.y)) {
    cobra = [{x:7,y:7}]; pts = 0; document.getElementById("pts").textContent = 0; return;
  }
  cobra.unshift(cab);
  if (cab.x === maca.x && cab.y === maca.y) {
    pts++; document.getElementById("pts").textContent = pts;
    maca = { x: Math.floor(Math.random()*N), y: Math.floor(Math.random()*N) };
  } else cobra.pop();
  ctx.clearRect(0, 0, 280, 280);
  ctx.fillStyle = "#ff4fd8"; ctx.fillRect(maca.x*T, maca.y*T, T-2, T-2);
  ctx.fillStyle = "#8266ff"; cobra.forEach(p => ctx.fillRect(p.x*T, p.y*T, T-2, T-2));
}, 145);`
  );
}

function appGenerico(tema) {
  const bruto = String(tema || "Meu App").trim().slice(0, 60) || "Meu App";
  const titulo = bruto.charAt(0).toUpperCase() + bruto.slice(1);
  const safeTitulo = escHtml(titulo);
  const safeKey = "bach_custom_" + (norm(bruto).replace(/[^a-z0-9]/g, "_").slice(0, 24) || "app");
  const jsonKey = JSON.stringify(safeKey).replace(/</g, "\\u003c");
  return montarHTML(
    titulo,
    ".row{display:flex;gap:8px;margin-bottom:10px}.item{display:flex;align-items:center;gap:8px;padding:10px;background:rgba(0,0,0,.28);border-radius:10px;margin-top:8px}.item.ok span{text-decoration:line-through;opacity:.55}.item span{flex:1;overflow-wrap:anywhere}.info{font-size:12px;color:#b4b8d8;margin-bottom:10px;text-align:center}",
    `<div class="card">
      <h1>✨ ${safeTitulo}</h1>
      <div class="info">App gerado pela BACH AI • Dados salvos no navegador</div>
      <div class="row">
        <input id="inp" style="margin:0" placeholder="Adicionar item em ${safeTitulo}...">
        <button onclick="add()">+</button>
      </div>
      <input id="busca" placeholder="🔎 Filtrar itens..." oninput="render()">
      <div id="lista"></div>
    </div>`,
    `const K = ${jsonKey};
let dados = [];
try {
  const p = JSON.parse(localStorage.getItem(K) || "[]");
  if (Array.isArray(p)) dados = p.filter(x => x && typeof x.t === "string");
} catch {}
function salvar() { try { localStorage.setItem(K, JSON.stringify(dados)); } catch {} }
function render() {
  const q = document.getElementById("busca").value.toLowerCase();
  const l = document.getElementById("lista"); l.innerHTML = "";
  dados.filter(x => x.t.toLowerCase().includes(q)).forEach((x) => {
    const idx = dados.indexOf(x);
    const d = document.createElement("div"); d.className = "item" + (x.ok ? " ok" : "");
    const s = document.createElement("span"); s.textContent = x.t;
    s.onclick = () => { dados[idx].ok = !dados[idx].ok; salvar(); render(); };
    const del = document.createElement("button"); del.className = "sec"; del.textContent = "🗑";
    del.onclick = () => { dados.splice(idx, 1); salvar(); render(); };
    d.append(s, del); l.append(d);
  });
}
function add() {
  const i = document.getElementById("inp");
  if (!i.value.trim()) return;
  dados.unshift({ t: i.value.trim().slice(0, 200), ok: false });
  i.value = ""; salvar(); render();
}
render();`
  );
}

function criarAppSobMedida(pedido) {
  const t = norm(pedido);
  let html = "";
  let nome = "app-personalizado.html";

  if (/\b(pomodoro|cronometro|temporizador|timer)\b/.test(t)) {
    html = appPomodoro(); nome = "pomodoro.html";
  } else if (/\b(notas|bloco de notas|anotacoes|diario)\b/.test(t)) {
    html = appNotas(); nome = "bloco-de-notas.html";
  } else if (/\b(gastos|financas|financeiro|orcamento|dinheiro|despesas)\b/.test(t)) {
    html = appFinancas(); nome = "controle-gastos.html";
  } else if (/\b(cobrinha|snake)\b/.test(t)) {
    html = appCobrinha(); nome = "jogo-cobrinha.html";
  } else {
    const tema = String(pedido || "")
      .replace(/^(?:crie|cria|criar|faz|faca|fazer|monte|monta|gere|gera|programe|desenvolva)\s+(?:um\s+|uma\s+)?(?:app|aplicativo|sistema|site|programa|jogo)\s*(?:de|sobre|para|com)?\s*/i, "")
      .trim()
      .slice(0, 60) || "Meu App";
    html = appGenerico(tema);
    nome = (norm(tema).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "meu-app") + ".html";
  }

  return {
    texto: "🛠️ **App criado completo (`" + nome + "`):**\n\n" +
      BT + "html\n" + html + "\n" + BT + "\n\n" +
      "▶️ Você já pode testar este app funcionando **aqui no chat** logo abaixo ou baixar/copiar o código!",
    previewHtml: html,
    previewTitle: "▶️ Preview ao vivo: " + nome
  };
}

function ultimoBotDoCtx(ctx) {
  const h = ctx?.history;
  if (!Array.isArray(h)) return "";
  for (let i = h.length - 1; i >= 0; i--) {
    if (h[i] && h[i].type !== "user" && h[i].text) return String(h[i].text);
  }
  return "";
}


function linguagemCodigo(nome, codigo) {
  const ext = String(nome || "").toLowerCase().split(".").pop();
  const mapa = {js:"javascript",mjs:"javascript",cjs:"javascript",jsx:"jsx",ts:"typescript",tsx:"tsx",py:"python",html:"html",htm:"html",css:"css",json:"json",sql:"sql",sh:"bash",bash:"bash",java:"java",c:"c",cpp:"cpp",go:"go",rs:"rust",php:"php",rb:"ruby",kt:"kotlin",swift:"swift",dart:"dart",cs:"csharp"};
  if (mapa[ext]) return mapa[ext];
  const s = String(codigo || "");
  if (/^\\s*<!doctype html|^\\s*<html\\b/i.test(s)) return "html";
  if (/\\bdef\\s+\\w+\\s*\\(|\\bprint\\s*\\(/.test(s)) return "python";
  if (/\\b(const|let|var|function|import|export)\\b|=>/.test(s)) return "javascript";
  if (/^\\s*\\{[\\s\\S]*\\}\\s*$/.test(s)) return "json";
  return "codigo";
}

function codigoEmBloco(codigo, lang) {
  const marca = String.fromCharCode(96);
  const trechos = String(codigo || "").match(new RegExp(marca + "+", "g")) || [];
  const maior = trechos.reduce((n, x) => Math.max(n, x.length), 2);
  const cerca = marca.repeat(maior + 1);
  return cerca + (lang || "txt") + "\\n" + String(codigo || "") + "\\n" + cerca;
}

function codigoAtual(contexto) {
  const a = contexto?.ultimoArquivo;
  return a && typeof a.texto === "string" && a.texto.trim()
    ? {nome:String(a.nome || "codigo-recebido.txt"), texto:a.texto}
    : null;
}

function revisarOuEstudarCodigo(contexto, estudar) {
  const a = codigoAtual(contexto);
  if (!a) return "📎 Ainda não tenho código acessível nesta conversa. Cole o código, toque em </> para ler a área de transferência ou anexe um arquivo/imagem. Depois use /revisar-codigo ou /estudar-codigo.";
  if (a.texto.length > 200000) return "⚠️ Código acima de 200.000 caracteres. Envie em partes menores para uma análise confiável.";
  const lang = linguagemCodigo(a.nome, a.texto), linhas = a.texto.split(/\\r?\\n/), alertas = [], segredos = [];
  const segredo = /(?:gh[pousr]_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{18,}|AIza[0-9A-Za-z_-]{25,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/;
  linhas.forEach((l,i) => {
    if (segredo.test(l)) segredos.push(i+1);
    if (/\\.innerHTML\\s*=\\s*[^;]*(?:\\+|\\$\\{)/.test(l)) alertas.push("Linha "+(i+1)+": possível HTML dinâmico; prefira textContent ou sanitização.");
    if (/\\beval\\s*\\(|\\bnew\\s+Function\\s*\\(/.test(l)) alertas.push("Linha "+(i+1)+": execução dinâmica de texto; não use com entrada não confiável.");
    if (/\\bdocument\\.write\\s*\\(/.test(l)) alertas.push("Linha "+(i+1)+": document.write pode sobrescrever o documento.");
    if (/\\b(?:os\\.system\\s*\\(|child_process\\.exec\\s*\\(|shell\\s*=\\s*True)/.test(l)) alertas.push("Linha "+(i+1)+": chamada de sistema; restrinja e valide as entradas.");
  });
  let sintaxe = "checagem automática indisponível para " + lang;
  if (lang === "json") {
    try { JSON.parse(a.texto); sintaxe = "JSON válido"; }
    catch(e) { sintaxe = "JSON inválido: " + String(e.message || e).slice(0,160); }
  } else if (lang === "javascript") {
    if (/\\b(?:import|export)\\b|^\\s*await\\b/m.test(a.texto)) sintaxe = "módulo moderno; análise estrutural, sem compilar imports/exports";
    else {
      try { new Function(a.texto); sintaxe = "JavaScript compilável; código não executado"; }
      catch(e) { sintaxe = "possível erro de sintaxe: " + String(e.message || e).slice(0,160); }
    }
  }
  const funcs = [...a.texto.matchAll(/\\bfunction\\s+([\\w$]+)/g)].map(x=>x[1]).slice(0,15);
  const resumo = [
    "🔎 **Revisão estática BACH AI**",
    "• Arquivo: "+a.nome+" • Linguagem provável: "+lang,
    "• "+linhas.length+" linhas • "+a.texto.length+" caracteres",
    "• Sintaxe: "+sintaxe,
    "• Funções: "+(funcs.join(", ") || "não identificadas"),
    segredos.length ? "🔐 Possível segredo nas linhas "+segredos.join(", ")+". Conteúdo ocultado; remova e revogue a chave se publicada." : "🔐 Nenhum padrão comum de chave detectado (não é garantia).",
    alertas.length ? "⚠️ **Pontos para revisar:**\\n"+alertas.slice(0,10).join("\\n") : "✅ Nenhum dos padrões de risco prioritários foi identificado.",
    "ℹ️ Não executei nem alterei o arquivo. A revisão estática não comprova que o programa funciona."
  ].join("\\n");
  if (!estudar) return resumo+"\\n\\n**Código original, sem reescrever:**\\n"+codigoEmBloco(a.texto,lang);
  const termos = [["if/else","decisões"],["for","repetições"],["=>","funções arrow"],["async","operações assíncronas"],["fetch(","requisições HTTP"],["localStorage","persistência local"],["addEventListener","eventos"],["import ","dependências"]];
  const achados = termos.filter(x=>a.texto.includes(x[0])).map(x=>"• "+x[0]+": "+x[1]+".");
  return "📚 **Estudo guiado do código**\\n\\n"+resumo+"\\n\\n**Conceitos encontrados:**\\n"+(achados.join("\\n")||"• Nenhum padrão básico encontrado.")+"\\n\\nEscolha uma função, acompanhe entradas e retornos e teste valores vazios e extremos.\\n\\n**Código original para copiar:**\\n"+codigoEmBloco(a.texto,lang);
}

function gerarCodigo(pedido) {
  const t = norm(pedido); let nome="estrutura-inicial.js", desc="modelo inicial", codigo="";
  if (/fibonacci/.test(t)) {
    nome="fibonacci.js"; desc="sequência de Fibonacci";
    codigo="function fibonacci(n) {\\n  if (!Number.isInteger(n) || n < 0 || n > 1000) throw new RangeError(\\"Use um inteiro entre 0 e 1000.\\");\\n  let a=0,b=1; const saida=[];\\n  for(let i=0;i<n;i++){ saida.push(a); [a,b]=[b,a+b]; }\\n  return saida;\\n}\\nconsole.log(fibonacci(10));";
  } else if (/calculadora/.test(t)) {
    nome="calculadora.js"; desc="operações básicas sem eval";
    codigo="function calcular(a,b,op){\\n  if(!Number.isFinite(a)||!Number.isFinite(b)) throw new TypeError(\\"Informe números válidos.\\");\\n  if(op===\\"+\\") return a+b; if(op===\\"-\\") return a-b;\\n  if(op===\\"*\\") return a*b; if(op===\\"/\\"){if(b===0) throw new RangeError(\\"Divisão por zero.\\");return a/b;}\\n  throw new Error(\\"Operação desconhecida.\\");\\n}\\nconsole.log(calcular(12,4,\\"/\\"));";
  } else if (/api|fetch|json/.test(t)) {
    nome="buscar-api.js"; desc="consulta JSON com validação HTTP";
    codigo="async function buscarJSON(url){\\n  const r=await fetch(url,{headers:{Accept:\\"application/json\\"}});\\n  if(!r.ok) throw new Error(\\"HTTP \\"+r.status);\\n  return r.json();\\n}\\nbuscarJSON(\\"https://jsonplaceholder.typicode.com/todos/1\\").then(console.log).catch(console.error);";
  } else if (/chatbot|bot|assistente/.test(t)) {
    nome="chatbot-regras.js"; desc="chatbot básico por regras locais";
    codigo="const regras=[\\n {termos:[\\"oi\\",\\"olá\\",\\"bom dia\\"],resposta:\\"Olá! Como posso ajudar?\\"},\\n {termos:[\\"ajuda\\",\\"socorro\\"],resposta:\\"Explique o que aconteceu.\\"},\\n {termos:[\\"tchau\\"],resposta:\\"Até mais!\\"}\\n];\\nfunction responder(frase){const s=String(frase||\\"\\").toLowerCase();const r=regras.find(x=>x.termos.some(t=>s.includes(t)));return r?r.resposta:\\"Ainda não sei responder.\\";}\\nconsole.log(responder(\\"oi\\"));";
  } else {
    const assunto=String(pedido||"meu projeto").replace(/[<>]/g,"").slice(0,80);
    codigo="/** Estrutura inicial para: "+assunto+" */\\nexport function executar(entrada){\\n  if(entrada==null) throw new TypeError(\\"A entrada é obrigatória.\\");\\n  // TODO: implemente as regras e testes específicos.\\n  return {ok:true,entrada};\\n}\\n";
  }
  return "💻 **Código gerado pela BACH AI**\\n• Arquivo: "+nome+"\\n• Objetivo: "+desc+"\\n\\n"+codigoEmBloco(codigo,"javascript")+"\\n\\nCopie/baixe o cartão. Revise antes de executar; para testar JS, use /executar.";
}

function criarIAInicial(tema) {
  const nome=String(tema||"Assistente de estudo").slice(0,60);
  const titulo=escHtml(nome), tituloJS=JSON.stringify(nome).replace(/</g,"\\\\u003c");
  const html="<!doctype html>\\n<html lang=\\"pt-BR\\"><head><meta charset=\\"utf-8\\"><meta name=\\"viewport\\" content=\\"width=device-width,initial-scale=1\\"><title>"+titulo+"</title><style>body{font:16px system-ui;background:#11131b;color:#f5f5f7;padding:24px;max-width:720px;margin:auto}.card{background:#202331;border:1px solid #45495d;border-radius:18px;padding:20px}textarea,button{font:inherit;border-radius:10px;padding:12px}textarea{box-sizing:border-box;width:100%;background:#131620;color:white;border:1px solid #45495d}button{margin-top:10px;background:#8270ef;color:white;border:0}.saida{white-space:pre-wrap;background:#131620;padding:12px;border-radius:10px}</style></head><body><main class=\\"card\\"><h1>🧠 "+titulo+"</h1><p>Protótipo didático local: classifica frases por palavras e exemplos. Não é um LLM.</p><textarea id=\\"pergunta\\" rows=\\"3\\" placeholder=\\"Digite uma mensagem\\"></textarea><button id=\\"analisar\\" type=\\"button\\">Analisar</button><div id=\\"saida\\" class=\\"saida\\">Aguardando mensagem.</div></main><script>\\"use strict\\";const nomeIA="+tituloJS+";const exemplos=[{t:\\"oi olá bom dia\\",c:\\"saudação\\"},{t:\\"ajuda socorro como faço\\",c:\\"ajuda\\"},{t:\\"obrigado valeu\\",c:\\"agradecimento\\"},{t:\\"erro bug não funciona\\",c:\\"problema\\"}];function tokens(s){return String(s||\\"\\").toLowerCase().normalize(\\"NFD\\").replace(/[\\\\u0300-\\\\u036f]/g,\\"\\").match(/[a-z0-9]+/g)||[];}function classificar(s){const entrada=tokens(s),p=Object.create(null);for(const e of exemplos){const w=tokens(e.t);let n=0;for(const x of entrada)if(w.includes(x))n++;if(n)p[e.c]=(p[e.c]||0)+n;}const r=Object.entries(p).sort((a,b)=>b[1]-a[1]);if(!r.length)return {classe:\\"não reconhecida\\",confianca:0};const total=r.reduce((s,x)=>s+x[1],0);return {classe:r[0][0],confianca:Math.round(r[0][1]/total*100)};}document.getElementById(\\"analisar\\").addEventListener(\\"click\\",()=>{const r=classificar(document.getElementById(\\"pergunta\\").value);document.getElementById(\\"saida\\").textContent=nomeIA+\\"\\\\nCategoria: \\"+r.classe+\\"\\\\nPontuação relativa: \\"+r.confianca+\\"%\\";});</script></body></html>";
  return {texto:"🤖 **Protótipo de IA criado: "+nome+"**\\n\\nCriei um classificador local simples por palavras/exemplos. É uma base didática, não um modelo de linguagem geral.\\n\\n"+codigoEmBloco(html,"html")+"\\n\\nO preview funcional aparece abaixo. Para uma IA maior, precisamos definir dados, arquitetura, treino e testes.",previewHtml:html,previewTitle:"🤖 Protótipo de IA — "+nome};
}

function tratarFerramentasCodigo(raw, contexto) {
  const s=String(raw||"").trim(); let m=s.match(/^\\/(revisar-codigo|estudar-codigo)$/i);
  if(m)return revisarOuEstudarCodigo(contexto,/estudar/i.test(m[1]));
  m=s.match(/^\\/codigo(?:\\s+([\\s\\S]+))?$/i);
  if(m)return m[1]?gerarCodigo(m[1]):"💻 Use /codigo fibonacci, /codigo calculadora, /codigo chatbot ou /codigo buscar api. Para algo personalizado, diga a entrada, o comportamento e o resultado esperado.";
  m=s.match(/^\\/criar-ia(?:\\s+([\\s\\S]+))?$/i);
  if(m)return criarIAInicial(m[1]||"Assistente de estudo");
  if(/^(?:crie|cria|criar|monte|monta|gere|gera|desenvolva|faz|faca)\\b[\\s\\S]{0,120}\\b(?:ia|intelig[eê]ncia artificial|chatbot)\\b/i.test(s))return criarIAInicial(s.slice(0,60));
  if(/^(?:revisa|revisar|analisa|analisar|verifica|verificar)\\b[\\s\\S]{0,80}\\b(?:codigo|código|script|arquivo)\\b/i.test(s))return revisarOuEstudarCodigo(contexto,false);
  return null;
}

function handle(text, context = {}) {
  const raw = String(text || "").trim();
  const t = norm(raw);
  if (!t) return null;

  const ferramentaCodigo = tratarFerramentasCodigo(raw, context);
  if (ferramentaCodigo) return ferramentaCodigo;

  for (const [re, resp] of GUIAS_TERMUX) {
    if (re.test(t)) return resp;
  }

  const antBot = ultimoBotDoCtx(context);
  if (/\b(abre|abrir)\b.*\b(terminal|termux|console|shell)\b/.test(t) ||
      (/^(?:nao consegue\??|(?:voce|vc) nao consegue abrir\??|abre|abrir)$/.test(t) && /termux|terminal|sandbox|executar/i.test(antBot))) {
    return "📱 **Sobre abrir o Terminal / Termux aqui:**\n" +
      "Por segurança do celular e do navegador, um site não consegue abrir o aplicativo **Termux** diretamente.\n\n" +
      "• Para comandos Linux/Bash: abra o app **Termux** no seu celular e cole os comandos.\n" +
      "• Para rodar **JavaScript ou HTML** aqui mesmo: use `/executar codigo` ou `/preview <h1>Oi</h1>`.";
  }

  if (/^(?:abre\s+)?(?:o\s+)?painel$/.test(t) && /meu-painel\.html|Preview ao vivo/i.test(antBot)) {
    return "🖼️ O painel criado apareceu no cartão **▶️ Preview ao vivo** logo acima — toque nele para testar ou use **⛶ Tela cheia**.";
  }

  // "Como posso criar um app?" -> explica de forma clara (estilo ChatGPT/Claude)
  if (/^como\s+(?:eu\s+)?(?:posso|faco|fazer|comeco|comecar\s+a)?\s*(?:criar|fazer|desenvolver|programar)\s+(?:um\s+|meu\s+)?(?:app|aplicativo|sistema)\b/.test(t)) {
    return "📱 **Como criar um app do zero (caminho prático):**\n\n" +
      "**1. Defina o objetivo em uma frase:** qual problema ele resolve e quais 2–3 telas precisa ter.\n" +
      "**2. Escolha a tecnologia pelo seu objetivo:**\n" +
      "• **Web / Celular leve (mais rápido):** HTML + CSS + JavaScript (roda em qualquer navegador e vira PWA instalável).\n" +
      "• **App nativo para Play Store / App Store:** React Native (JS) ou Flutter (Dart).\n" +
      "• **Sem código (protótipo rápido):** FlutterFlow, Glide ou Bubble.\n\n" +
      "**3. Comece pequeno:** faça primeiro uma tela funcional salvando no `localStorage`, depois vá evoluindo.\n\n" +
      "💡 Se quiser testar na prática agora, **eu posso criar um app funcional aqui no chat para você** — me diga qual ideia você quer (ou digite `/app pomodoro`, `/app notas`, `/app gastos`).";
  }

  // Pedido vago ("vc pode criar para mim um?" / "cria um pra mim") -> pergunta qual tema em vez de despejar painel genérico
  if (/^(?:(?:voce|vc)\s+)?(?:pode\s+)?(?:criar|cria|fazer|faz)\s+(?:um\s+)?(?:para mim|pra mim)(?:\s+um)?$/.test(t)) {
    if (/termux|bash|chmod|\.sh|script/i.test(antBot)) return gerarScriptTermuxPronto();
    return "Claro! Posso montar o código HTML/CSS/JS completo e abrir funcionando aqui no chat mesmo.\n\nQual tipo de app você quer? Pode escolher um pronto (**pomodoro**, **bloco de notas**, **controle de gastos**, **calculadora**, **cobrinha**) ou me dizer qualquer ideia sua (ex.: `/app lista de compras`).";
  }

  const ehPesquisaOuPergunta = /\b(pesquis\w*|procur\w*|busc\w*|explic\w*|o que|como|porque|por que|qual|quais|quem)\b/.test(t);
  if (!ehPesquisaOuPergunta && /\b(cria|crie|criar|faz|faca|fazer|gera|gere)\b/.test(t) && t.split(" ").length <= 7 &&
      (/\b(e so criar|e so fazer|abre ai|abre e cria|cria ai|faz ai)\b/.test(t) ||
       /^(?:entendi+|ok|blz|pode|vamos|entao)?\s*(?:cria|crie|criar|faz|fazer)(?:\s+(?:ai|isso|um|uma))?$/.test(t))) {
    if (/termux|bash|chmod|\.sh|script/i.test(antBot)) return gerarScriptTermuxPronto();
    return "Qual app você quer que eu crie? Me diga o tema (ex.: `cria um app de controle de gastos` ou `/app pomodoro`)!";
  }

  const m = raw.match(/^\/app(?:\s+([\s\S]+))?$/i);
  if (m) {
    if (!m[1]) {
      return "🛠️ **Criador de Apps da BACH AI:**\n" +
        "• `/app pomodoro` • `/app bloco de notas` • `/app controle de gastos` • `/app jogo da cobrinha`\n" +
        "• Ou qualquer tema: `/app academia`";
    }
    return criarAppSobMedida(m[1]);
  }

  if (/^(?:crie|cria|criar|faz|faca|fazer|monte|monta|gere|gera|programe|desenvolva)\s+(?:um\s+|uma\s+)?(?:app|aplicativo|sistema|programa)\b/i.test(t) &&
      !/\b(ia|inteligencia artificial|chatbot|velha|calculadora|tarefas)\b/.test(t)) {
    return criarAppSobMedida(raw);
  }

  return null;
}

export const ProgramacaoTermux = { handle, criarAppSobMedida };
