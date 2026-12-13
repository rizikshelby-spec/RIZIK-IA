/* BACH AI — Aprendizado Curado 1.0
 * Guarda exemplos locais revisáveis; não altera pesos nem aprende respostas automaticamente.
 */
const KEY = "bach_learning_examples_v1", MAX_ITEMS = 2000, MAX_TEXT = 1200;
const LABELS = new Set(["saudacao","habilidades","pesquisa","criar_app","termux_dev","reclamacao","humor_jogo","utilidades","traducao_texto","recomendacao","memoria_eu","conversa_geral"]);
const BAD = new Set(["__proto__","constructor","prototype"]);
function ehDadoSensivel(texto) {
  const s = String(texto || "").trim();
  return /(?:gh[pousr]_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/i.test(s)
    || /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(s)
    || /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/.test(s)
    || /\b\d{10,11}\b/.test(s)
    || /\b(?:senha|password|authorization|api[_ -]?key|secret|token)\s*[:=]\s*\S+/i.test(s)
    || /\bmeu nome (?:e|é)\s+[a-zà-ÿ]+/i.test(s)
    || /^\/(?:adm|admsenha|ghconfig|chave)\b/i.test(s);
}

function normalizar(s) { return String(s||"").normalize("NFKC").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim(); }
function limparTexto(v) { return typeof v==="string" ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g," ").trim().slice(0,MAX_TEXT) : ""; }
function ler() {
  try { const a=JSON.parse(globalThis.localStorage?.getItem(KEY)||"[]"); if(!Array.isArray(a)) return [];
    const limpos = a.filter(x=>x&&typeof x==="object"&&!Array.isArray(x)&&typeof x.input==="string"&&typeof x.label==="string"&&LABELS.has(x.label)&&limparTexto(x.input).length>=3&&!ehDadoSensivel(x.input)).slice(-MAX_ITEMS);
    if (limpos.length !== a.length) {
      try { globalThis.localStorage?.setItem(KEY, JSON.stringify(limpos)); } catch {}
    }
    return limpos;
  } catch { return []; }
}
function salvar(a) { try { if(!globalThis.localStorage?.setItem) return false; globalThis.localStorage.setItem(KEY,JSON.stringify(a.slice(-MAX_ITEMS))); return true; } catch { return false; } }
function curar(raw) {
  if(!Array.isArray(raw)) return {items:[],rejected:1};
  const seen=new Set(),items=[]; let rejected=0;
  for(const row of raw.slice(0,MAX_ITEMS*3)) {
    if(!Array.isArray(row)||row.length<2) {rejected++;continue;}
    const input=limparTexto(row[0]),label=String(row[1]||"").trim(),key=normalizar(input);
    if(input.length<3||!LABELS.has(label)||!key||seen.has(key)||ehDadoSensivel(input)) {rejected++;continue;}
    seen.add(key); items.push({input,label,source:"curadoria-local",createdAt:new Date().toISOString()});
    if(items.length>=MAX_ITEMS) break;
  }
  return {items,rejected};
}
function status() { const items=ler(),counts={}; for(const x of items) counts[x.label]=(counts[x.label]||0)+1; return {total:items.length,labels:counts,storage:"localStorage",changesWeights:false}; }
function handle(text) {
  const raw=String(text||"").trim();
  if(/^\/(aprendizado|status-aprendizado)$/i.test(raw)) {
    const s=status();
    return "🧠 **Aprendizado curado da BACH**\n\nExemplos locais revisáveis: **"+s.total+"**\nCategorias: "+(Object.keys(s.labels).length?Object.entries(s.labels).map(([k,v])=>k+": "+v).join(" • "):"nenhuma")+"\n\nOs exemplos ficam neste navegador e ainda não alteram os pesos da rede neural. Use /ensinar pergunta => intenção para adicionar um exemplo e /exportar-aprendizado para revisar/exportar.";
  }
  if(/^\/exportar-aprendizado$/i.test(raw)) {
    const items=ler(); return "📦 **Dataset local para revisão**\n\n"+JSON.stringify(items,null,2)+"\n\nTotal: "+items.length+". Remova dados pessoais antes de usar no treinamento.";
  }
  const m=raw.match(/^\/ensinar\s+([\s\S]+?)\s*=>\s*([a-z_]+)$/i);
  if(m) {
    const input=limparTexto(m[1]),label=m[2].toLowerCase();
    if(input.length<3) return "A pergunta precisa ter pelo menos 3 caracteres.";
    if(ehDadoSensivel(input)) return "🔒 Não vou guardar senha, token, e-mail, telefone, CPF ou dado pessoal identificável no dataset. Use um exemplo fictício."
    if(!LABELS.has(label)||BAD.has(label)) return "Intenção não permitida. Use: "+[...LABELS].join(", ")+".";
    const items=ler(),key=normalizar(input);
    if(items.some(x=>normalizar(x.input)===key)) return "Esse exemplo já existe; evitei duplicá-lo.";
    items.push({input,label,source:"usuario-revisar",createdAt:new Date().toISOString()});
    if(!salvar(items)) return "Não consegui salvar neste navegador. Verifique o armazenamento disponível.";
    return "📚 Exemplo guardado para revisão: **"+label+"**. Isso ainda não muda os pesos nem treina a rede automaticamente. Use /aprendizado para conferir.";
  }
  return null;
}
export const Aprendizado={handle,status,curar,normalizar,labels:[...LABELS]};
