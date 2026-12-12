/* BACH AI 7.9 — BUSCADOR MULTI-SITES DE VÍDEOS, MÍDIAS, YOUTUBE & GITHUB (Módulo 46)
 * - Busca vídeos em TODOS os sites: YouTube, Dailymotion, Vimeo, PeerTube (SepiaSearch),
 *   Internet Archive (MP4 diretos), Bing Vídeos, Yahoo Vídeos e DuckDuckGo.
 * - Intercala resultados de fontes diferentes para não depender só do YouTube.
 * - Entrega links compatíveis com a Galeria e Player Completo do index.html (Qualidade, Pular, Tela Cheia e Playlist).
 */

import { Mente } from "./mente.js?v=78";

const K_GH_SEARCH = "bach_last_github_search_v1";
const BT = String.fromCharCode(96).repeat(3);

const norm = t => String(t || "").slice(0, 600).toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9\s./_-]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

function urlHttpSegura(u) {
  try {
    const p = new URL(String(u || "").trim());
    return (p.protocol === "https:" || p.protocol === "http:") ? p.href : null;
  } catch { return null; }
}

function decodeBase64Utf8Seguro(b64Raw) {
  let b64 = String(b64Raw || "").replace(/-/g, "+").replace(/_/g, "/").replace(/\s+/g, "");
  while (b64.length % 4) b64 += "=";
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

function desembrulharUrl(link) {
  let out = String(link || "").trim();
  if (out.startsWith("//")) out = "https:" + out;
  try {
    const u = new URL(out);
    if (u.hostname.includes("duckduckgo.com")) return u.searchParams.get("uddg") || out;
    if (u.hostname.includes("search.yahoo.com")) {
      const mRu = out.match(/\/RU=([^/]+)/i);
      if (mRu) return decodeURIComponent(mRu[1]);
    }
    if (u.hostname.includes("bing.com") && u.pathname.startsWith("/ck/")) {
      const rawU = u.searchParams.get("u") || "";
      if (rawU.startsWith("a1")) {
        const dec = decodeBase64Utf8Seguro(rawU.slice(2));
        if (/^https?:\/\//i.test(dec)) return dec;
      }
    }
  } catch {}
  return out;
}

async function fetchJson(url, ms = 8500) {
  const c = new AbortController(); const id = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { signal: c.signal }); return r.ok ? await r.json() : null; }
  catch { return null; } finally { clearTimeout(id); }
}

async function fetchText(url, ms = 11000) {
  const c = new AbortController(); const id = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { signal: c.signal }); return r.ok ? await r.text() : ""; }
  catch { return ""; } finally { clearTimeout(id); }
}

function parseJsonEmTexto(txt) {
  const s = String(txt || "");
  const ini = s.indexOf("{");
  const fim = s.lastIndexOf("}");
  if (ini < 0 || fim <= ini) return null;
  try { return JSON.parse(s.slice(ini, fim + 1)); } catch { return null; }
}

async function tentarBlobDownload(url, maxBytes = 15 * 1024 * 1024) {
  const c = new AbortController(); const id = setTimeout(() => c.abort(), 14000);
  try {
    const r = await fetch(url, { signal: c.signal });
    if (!r.ok) return null;
    const len = Number(r.headers.get("content-length") || 0);
    if (len > maxBytes) return null;
    const blob = await r.blob();
    if (blob.size > maxBytes || blob.size < 200) return null;
    return URL.createObjectURL(blob);
  } catch { return null; } finally { clearTimeout(id); }
}

function injetarCardsMidiaNoChat(itens) {
  if (typeof document === "undefined" || !Array.isArray(itens) || !itens.length) return;
  const inserir = () => {
    const chatEl = document.getElementById("chat");
    if (!chatEl) return;
    itens.forEach(item => {
      if (item.kind === "youtube" || item.kind === "video") return;
      const u = urlHttpSegura(item.url);
      if (!u) return;
      const card = document.createElement("div");
      card.className = "cartao";
      card.style.maxWidth = "min(92%, 580px)";

      const top = document.createElement("div");
      top.className = "topo";
      const tit = document.createElement("span");
      tit.textContent = item.titulo;

      if (item.kind === "github") {
        const btnAbrir = document.createElement("a");
        btnAbrir.href = u;
        btnAbrir.target = "_blank";
        btnAbrir.rel = "noopener noreferrer";
        btnAbrir.textContent = "🐙 Abrir ↗";
        btnAbrir.style.cssText = "padding:5px 10px;border-radius:8px;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#fff;font-size:12px;font-weight:bold;text-decoration:none";
        top.append(tit, btnAbrir);
      } else {
        const btnBaixar = document.createElement("button");
        btnBaixar.textContent = "⬇️ Baixar";
        btnBaixar.onclick = async () => {
          btnBaixar.disabled = true; btnBaixar.textContent = "⏳ Baixando...";
          const blobUrl = await tentarBlobDownload(u);
          if (blobUrl) {
            const a = document.createElement("a");
            a.href = blobUrl;
            a.download = item.arquivo || "midia-bach";
            a.click();
            setTimeout(() => URL.revokeObjectURL(blobUrl), 8000);
            btnBaixar.textContent = "✅ Baixado";
          } else {
            window.open(u, "_blank", "noopener,noreferrer");
            btnBaixar.textContent = "↗️ Aberto";
          }
          setTimeout(() => { btnBaixar.disabled = false; btnBaixar.textContent = "⬇️ Baixar"; }, 2200);
        };
        top.append(tit, btnBaixar);

        const linkPagina = document.createElement("a");
        linkPagina.href = urlHttpSegura(item.pagina || u) || u;
        linkPagina.target = "_blank";
        linkPagina.rel = "noopener noreferrer";
        linkPagina.textContent = "Fonte ↗";
        linkPagina.style.cssText = "color:var(--accent2);font-size:12px;font-weight:bold;text-decoration:none;padding:0 4px";
        top.appendChild(linkPagina);
      }

      card.appendChild(top);

      if (item.kind === "image") {
        const img = document.createElement("img");
        img.src = u; img.alt = item.titulo; img.loading = "lazy";
        img.style.cssText = "width:100%;max-height:280px;object-fit:contain;background:#080912;display:block";
        card.appendChild(img);
      } else if (item.kind === "audio") {
        const wrap = document.createElement("div");
        wrap.style.cssText = "padding:8px 10px;display:flex;align-items:center;gap:8px;flex-wrap:wrap";
        const btnOuvir = document.createElement("button");
        btnOuvir.textContent = "▶️ Ouvir aqui";
        btnOuvir.style.cssText = "padding:6px 12px;font-size:12px;border-radius:8px;background:rgba(255,255,255,.12)";
        btnOuvir.onclick = async () => {
          btnOuvir.disabled = true; btnOuvir.textContent = "⏳ Carregando áudio...";
          const blobUrl = await tentarBlobDownload(u, 15 * 1024 * 1024);
          const el = document.createElement("audio");
          el.controls = true;
          el.src = blobUrl || u;
          el.style.cssText = "width:100%;height:38px";
          wrap.innerHTML = ""; wrap.appendChild(el);
          el.play().catch(() => {});
        };
        wrap.appendChild(btnOuvir);
        card.appendChild(wrap);
      }
      chatEl.appendChild(card);
    });
    chatEl.scrollTop = chatEl.scrollHeight;
  };

  setTimeout(() => requestAnimationFrame(inserir), 90);
}

/* ================= 1. BUSCA DE VÍDEOS EM TODOS OS SITES ================= */

const fmtDur = seg => {
  const n = Number(seg);
  if (!Number.isFinite(n) || n <= 0) return "";
  const m = Math.floor(n / 60), s = Math.floor(n % 60);
  return m + ":" + String(s).padStart(2, "0");
};

function extrairIdYouTube(url) {
  const m = String(url || "").match(/(?:youtube\.com\/(?:watch\?(?:[^)\s"'<>]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  return m ? m[1] : null;
}

function limparTituloVideo(raw) {
  const t = String(raw || "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/[#*_`\[\]]/g, "")
    .replace(/\s*[-|•]\s*(?:YouTube|Dailymotion|Vimeo|Twitch|TikTok|Rumble|UOL|Globo)$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!t || t.length < 3) return "";
  if (/^(?:assistir|ver|watch|youtube|dailymotion|vimeo|reproduzir|tudo|modo de ia|videos?|v[íi]deos?|imagens?|shorts?|image|thumbnail|reproduzir vídeo|\d{1,2}:\d{2}(?::\d{2})?)$/i.test(t)) return "";
  if (/^https?:\/\//i.test(t)) return "";
  return t.slice(0, 72);
}

function extrairVideosYouTubeDeMarkdown(txt, buscaFallback = "") {
  const s = String(txt || "");
  const porId = new Map();

  for (const m of s.matchAll(/\[([^\]\n]{2,180})\]\(((?:https?:)?\/\/[^)\s]+)\)/g)) {
    if (m.index > 0 && s[m.index - 1] === "!") continue;
    const dest = desembrulharUrl(m[2]);
    if (/bing\.com\/aclick|googleadservices|doubleclick/i.test(dest)) continue;
    const id = extrairIdYouTube(dest);
    if (!id) continue;
    const tit = limparTituloVideo(m[1]);
    if (tit && (!porId.has(id) || porId.get(id).generico)) porId.set(id, { titulo: tit, generico: false });
    else if (!porId.has(id)) porId.set(id, { titulo: "", generico: true });
  }

  for (const m of s.matchAll(/(?:https?:)?\/\/[^\s)"'<>]+/g)) {
    const dest = desembrulharUrl(m[0]);
    if (/bing\.com\/aclick|googleadservices|doubleclick|ytimg\.com/i.test(dest)) continue;
    const id = extrairIdYouTube(dest);
    if (!id) continue;
    if (!porId.has(id) || porId.get(id).generico) {
      const trechoAntes = s.slice(Math.max(0, m.index - 180), m.index);
      const linhas = trechoAntes.split(/\r?\n/).map(l => limparTituloVideo(l)).filter(Boolean);
      const tit = linhas.length ? linhas[linhas.length - 1] : "";
      if (tit) porId.set(id, { titulo: tit, generico: false });
      else if (!porId.has(id)) porId.set(id, { titulo: "", generico: true });
    }
  }

  const out = [];
  let n = 1;
  for (const [id, info] of porId.entries()) {
    const titFinal = info.titulo || ("Vídeo " + (buscaFallback ? "sobre " + buscaFallback + " " : "") + "#" + n);
    out.push({ kind: "youtube", fonte: "YouTube", titulo: "📺 " + titFinal, url: "https://www.youtube.com/watch?v=" + id });
    n++;
    if (out.length >= 6) break;
  }
  return out;
}

async function buscarYouTubeDiretoJina(busca) {
  const txt = await fetchText("https://r.jina.ai/https://www.youtube.com/results?search_query=" + encodeURIComponent(busca), 10500);
  return extrairVideosYouTubeDeMarkdown(txt, busca);
}

async function buscarYouTubeBing(busca) {
  const txt = await fetchText("https://r.jina.ai/https://www.bing.com/search?q=" + encodeURIComponent("site:youtube.com/watch " + busca) + "&setlang=pt-br&cc=BR", 9500);
  return extrairVideosYouTubeDeMarkdown(txt, busca);
}

async function buscarYouTubeYahoo(busca) {
  const txt = await fetchText("https://r.jina.ai/https://br.search.yahoo.com/search?p=" + encodeURIComponent("site:youtube.com/watch " + busca), 9500);
  return extrairVideosYouTubeDeMarkdown(txt, busca);
}

async function buscarYouTubeDDG(busca) {
  const txt = await fetchText("https://r.jina.ai/https://html.duckduckgo.com/html/?kl=br-pt&q=" + encodeURIComponent("site:youtube.com/watch " + busca), 9500);
  return extrairVideosYouTubeDeMarkdown(txt, busca);
}

async function buscarYouTubePipedRapido(busca) {
  const data = await fetchJson("https://pipedapi.kavin.rocks/search?q=" + encodeURIComponent(busca) + "&filter=videos", 3500);
  const items = Array.isArray(data?.items) ? data.items : [];
  const out = [];
  for (const it of items) {
    const mId = String(it?.url || "").match(/v=([A-Za-z0-9_-]{11})/);
    if (!mId) continue;
    const dur = fmtDur(it.duration);
    out.push({
      kind: "youtube",
      fonte: "YouTube",
      titulo: "📺 " + String(it.title || "Vídeo no YouTube").slice(0, 68) + (dur ? " (" + dur + ")" : ""),
      url: "https://www.youtube.com/watch?v=" + mId[1]
    });
    if (out.length >= 6) break;
  }
  return out;
}

async function buscarYouTubeInvidiousRapido(busca) {
  const data = await fetchJson("https://inv.nadeko.net/api/v1/search?q=" + encodeURIComponent(busca) + "&type=video", 3500);
  if (!Array.isArray(data)) return [];
  const out = [];
  for (const it of data) {
    if (!it?.videoId || !/^[A-Za-z0-9_-]{11}$/.test(it.videoId)) continue;
    const dur = fmtDur(it.lengthSeconds);
    out.push({
      kind: "youtube",
      fonte: "YouTube",
      titulo: "📺 " + String(it.title || "Vídeo no YouTube").slice(0, 68) + (dur ? " (" + dur + ")" : ""),
      url: "https://www.youtube.com/watch?v=" + it.videoId
    });
    if (out.length >= 6) break;
  }
  return out;
}

async function buscarVideosYouTube(busca) {
  const [rYT, rInv, rPiped, rDDG, rYahoo, rBing] = await Promise.allSettled([
    buscarYouTubeDiretoJina(busca),
    buscarYouTubeInvidiousRapido(busca),
    buscarYouTubePipedRapido(busca),
    buscarYouTubeDDG(busca),
    buscarYouTubeYahoo(busca),
    buscarYouTubeBing(busca)
  ]);
  const todos = [
    ...(rInv.status === "fulfilled" ? rInv.value : []),
    ...(rPiped.status === "fulfilled" ? rPiped.value : []),
    ...(rYT.status === "fulfilled" ? rYT.value : []),
    ...(rDDG.status === "fulfilled" ? rDDG.value : []),
    ...(rYahoo.status === "fulfilled" ? rYahoo.value : []),
    ...(rBing.status === "fulfilled" ? rBing.value : [])
  ];
  const seen = new Set();
  const unicos = [];
  for (const v of todos) {
    if (!seen.has(v.url)) { seen.add(v.url); unicos.push(v); }
  }
  return unicos.slice(0, 6);
}

/* ---------- Dailymotion ---------- */
async function buscarVideosDailymotion(busca) {
  const out = [], seen = new Set();
  const apiUrl = "https://api.dailymotion.com/videos?search=" + encodeURIComponent(busca) + "&fields=id,title,duration&limit=5&localization=br";
  const txtApi = await fetchText("https://r.jina.ai/" + apiUrl, 8500);
  const json = parseJsonEmTexto(txtApi);
  if (Array.isArray(json?.list)) {
    for (const v of json.list) {
      if (!v?.id || seen.has(v.id)) continue;
      seen.add(v.id);
      const dur = fmtDur(v.duration);
      out.push({
        kind: "dailymotion",
        fonte: "Dailymotion",
        titulo: "🎞️ " + String(v.title || "Vídeo Dailymotion").slice(0, 66) + (dur ? " (" + dur + ")" : ""),
        url: "https://www.dailymotion.com/video/" + v.id
      });
    }
  }

  if (out.length < 3) {
    const [bTxt, yTxt] = await Promise.allSettled([
      fetchText("https://r.jina.ai/https://www.bing.com/search?q=" + encodeURIComponent("site:dailymotion.com/video " + busca) + "&setlang=pt-br&cc=BR", 8500),
      fetchText("https://r.jina.ai/https://br.search.yahoo.com/search?p=" + encodeURIComponent("site:dailymotion.com/video " + busca), 8500)
    ]);
    for (const r of [bTxt, yTxt]) {
      if (r.status !== "fulfilled") continue;
      for (const m of String(r.value || "").matchAll(/\[([^\]\n]{3,160})\]\(((?:https?:)?\/\/[^)\s]+)\)/g)) {
        const dest = desembrulharUrl(m[2]);
        const mId = dest.match(/dailymotion\.com\/video\/([A-Za-z0-9]+)/i);
        if (!mId || seen.has(mId[1])) continue;
        const tit = limparTituloVideo(m[1]);
        if (!tit) continue;
        seen.add(mId[1]);
        out.push({
          kind: "dailymotion",
          fonte: "Dailymotion",
          titulo: "🎞️ " + tit,
          url: "https://www.dailymotion.com/video/" + mId[1]
        });
        if (out.length >= 4) break;
      }
    }
  }
  return out.slice(0, 4);
}

/* ---------- Vimeo ---------- */
async function buscarVideosVimeo(busca) {
  const out = [], seen = new Set();
  const [bTxt, dTxt] = await Promise.allSettled([
    fetchText("https://r.jina.ai/https://www.bing.com/search?q=" + encodeURIComponent("site:vimeo.com " + busca) + "&setlang=pt-br&cc=BR", 8500),
    fetchText("https://r.jina.ai/https://html.duckduckgo.com/html/?kl=br-pt&q=" + encodeURIComponent("site:vimeo.com " + busca), 8500)
  ]);
  for (const r of [bTxt, dTxt]) {
    if (r.status !== "fulfilled") continue;
    for (const m of String(r.value || "").matchAll(/\[([^\]\n]{3,160})\]\(((?:https?:)?\/\/[^)\s]+)\)/g)) {
      const dest = desembrulharUrl(m[2]);
      const mId = dest.match(/vimeo\.com\/(?:video\/)?(\d{5,12})/i);
      if (!mId || seen.has(mId[1])) continue;
      const tit = limparTituloVideo(m[1]);
      if (!tit) continue;
      seen.add(mId[1]);
      out.push({
        kind: "vimeo",
        fonte: "Vimeo",
        titulo: "🎬 " + tit,
        url: "https://vimeo.com/" + mId[1]
      });
      if (out.length >= 3) break;
    }
  }
  return out.slice(0, 3);
}

/* ---------- PeerTube (SepiaSearch — milhares de servidores de vídeo) ---------- */
async function buscarVideosPeerTube(busca) {
  const url = "https://sepiasearch.org/api/v1/search/videos?search=" + encodeURIComponent(busca) + "&count=4";
  let data = await fetchJson(url, 4500);
  if (!data) {
    const txt = await fetchText("https://r.jina.ai/" + url, 7500);
    data = parseJsonEmTexto(txt);
  }
  const items = Array.isArray(data?.data) ? data.data : [];
  const out = [];
  for (const it of items) {
    const u = urlHttpSegura(it?.url);
    if (!u) continue;
    const dur = fmtDur(it.duration);
    out.push({
      kind: "peertube",
      fonte: "PeerTube",
      titulo: "🎥 " + String(it.name || "Vídeo PeerTube").slice(0, 64) + (dur ? " (" + dur + ")" : ""),
      url: u
    });
    if (out.length >= 3) break;
  }
  return out;
}

/* ---------- Buscador Geral de Vídeos na Web (Bing Vídeos + Yahoo Vídeos: Twitch, TikTok, Rumble, UOL, G1, etc.) ---------- */
const RE_DOMINIO_BUSCA_VIDEO = /(?:bing\.com|yahoo\.com|duckduckgo\.com|microsoft\.com|google\.com|googleadservices|doubleclick|jina\.ai|youtube\.com|youtu\.be)/i;

function extrairVideosWebGerais(txt) {
  const out = [], seen = new Set();
  for (const m of String(txt || "").matchAll(/\[([^\]\n]{3,160})\]\(((?:https?:)?\/\/[^)\s]+)\)/g)) {
    if (m.index > 0 && txt[m.index - 1] === "!") continue;
    const dest = desembrulharUrl(m[2]);
    const uSeg = urlHttpSegura(dest);
    if (!uSeg || seen.has(uSeg) || RE_DOMINIO_BUSCA_VIDEO.test(uSeg)) continue;
    if (!/\b(video|watch|twitch\.tv|tiktok\.com|rumble\.com|odysee\.com|dailymotion\.com|vimeo\.com|ted\.com|kwai\.com|bilibili\.com|uol\.com|globo\.com|g1\.globo|archive\.org|\.mp4|\.webm)/i.test(uSeg)) {
      continue;
    }
    const tit = limparTituloVideo(m[1]);
    if (!tit) continue;
    seen.add(uSeg);
    let dom = "Web";
    try { dom = new URL(uSeg).hostname.replace(/^www\./, ""); } catch {}
    out.push({
      kind: "webvideo",
      fonte: dom,
      titulo: "🎬 " + tit + " (" + dom + ")",
      url: uSeg
    });
    if (out.length >= 5) break;
  }
  return out;
}

async function buscarVideosWebGerais(busca) {
  const [bVid, yVid] = await Promise.allSettled([
    fetchText("https://r.jina.ai/https://www.bing.com/videos/search?q=" + encodeURIComponent(busca) + "&setlang=pt-br&cc=BR", 9500),
    fetchText("https://r.jina.ai/https://br.video.search.yahoo.com/search/video?p=" + encodeURIComponent(busca), 9500)
  ]);
  const todos = [
    ...(bVid.status === "fulfilled" ? extrairVideosWebGerais(bVid.value) : []),
    ...(yVid.status === "fulfilled" ? extrairVideosWebGerais(yVid.value) : [])
  ];
  const seen = new Set();
  return todos.filter(v => { if (seen.has(v.url)) return false; seen.add(v.url); return true; }).slice(0, 4);
}

function intercalarVideos(grupos, max = 9) {
  const out = [], seen = new Set();
  let adicionou = true, rodada = 0;
  while (out.length < max && adicionou) {
    adicionou = false;
    for (const grp of grupos) {
      if (rodada < grp.length) {
        adicionou = true;
        const item = grp[rodada];
        if (item && !seen.has(item.url)) {
          seen.add(item.url);
          out.push(item);
          if (out.length >= max) break;
        }
      }
    }
    rodada++;
  }
  return out;
}

async function buscarVideosTodosSites(busca) {
  const [rYT, rDM, rVM, rIA, rPT, rGerais] = await Promise.allSettled([
    buscarVideosYouTube(busca),
    buscarVideosDailymotion(busca),
    buscarVideosVimeo(busca),
    buscarVideosOuFilmesLivres(busca, false),
    buscarVideosPeerTube(busca),
    buscarVideosWebGerais(busca)
  ]);

  const yt = rYT.status === "fulfilled" ? rYT.value : [];
  const dm = rDM.status === "fulfilled" ? rDM.value : [];
  const vm = rVM.status === "fulfilled" ? rVM.value : [];
  const ia = rIA.status === "fulfilled" ? rIA.value : [];
  const pt = rPT.status === "fulfilled" ? rPT.value : [];
  const gr = rGerais.status === "fulfilled" ? rGerais.value : [];

  return intercalarVideos([yt, dm, vm, ia, pt, gr], 9);
}

function limparConsultaYouTube(raw) {
  let b = String(raw || "")
    .replace(/^\/?(?:youtube|videos|v[íi]deos)\s*/i, "")
    .replace(/\b(?:no|do|pelo|na|de|para|pro)\s+(?:youtube|dailymotion|vimeo)\b/gi, " ")
    .replace(/\b(?:youtube|dailymotion|vimeo)\b/gi, " ")
    .replace(/[?!.]+$/, "")
    .replace(/\s+/g, " ")
    .trim();

  for (let i = 0; i < 6; i++) {
    b = b.replace(/^(?:pode|consegue|quero|queria|me|abre|abrir|manda|mandar|mande|envia|enviar|envie|passa|passar|passe|busca|buscar|busque|procura|procurar|procure|pesquisa|pesquisar|pesquise|acha|achar|toca|tocar|assistir|ver|ouvir|pega|pegar|um|uma|uns|umas|v[aá]rios|varias|v[aá]rias|muitos|muitas|links?(?:\s+de)?|algo|algum|alguma|v[íi]deos?|sobre|de|da|do|com|para|pra)\s+/i, "").trim();
  }
  b = b.replace(/^(?:v[aá]rios\s+|uns\s+)?v[íi]deos?\s+(?:de|sobre|do|da|para|pra)?\s*/i, "").trim();
  if (/^(?:youtube|dailymotion|vimeo|v[íi]deos?|links?|pesquisa|pesquisar|busca|buscar|assistir|abrir|abre|v[aá]rios)$/i.test(b)) return "";
  return b;
}

async function tratarPedidoYouTube(s, t) {
  const ehPerguntaArquivoVideo = /\b(esse|este|desse|deste|meu|enviei|mandei)\s+v[íi]deo\b|\b(dura[cç][aã]o|resolu[cç][aã]o|escrito|texto|áudio|audio|som)\s+do\s+v[íi]deo\b/i.test(s);
  if (ehPerguntaArquivoVideo) return null;

  const pediuSoYT = /\byoutube\b/.test(t);
  const pediuDM = /\bdailymotion\b/.test(t);
  const pediuVM = /\bvimeo\b/.test(t);
  const ehVideo = pediuSoYT || pediuDM || pediuVM ||
    /^(?:\/?v[íi]deos?\b|(?:pode\s+|consegue\s+|quero\s+|queria\s+|me\s+)?(?:abre|abrir|manda|mandar|mande|envia|enviar|envie|passa|passar|passe|busca|buscar|busque|procura|procurar|procure|pesquisa|pesquisar|pesquise|toca|tocar|acha|achar|ver|assistir)\s+(?:um\s+|uns\s+|v[aá]rios\s+|muitos\s+)?v[íi]deos?\b)/i.test(s.trim()) ||
    /\bv[íi]deos?\s+(?:sobre|de|do|da|para|pra)\b/i.test(s);
  if (!ehVideo) return null;

  const busca = limparConsultaYouTube(s);
  if (!busca) {
    return {
      texto: "🎬 Me diga o tema dos vídeos que você quer assistir (ex.: `Me manda vídeos de jogos`, `vídeos de futebol` ou `vídeos de receita`)!",
      origem: "🎬 vídeos multi-sites"
    };
  }

  let videos = [];
  if (pediuSoYT) videos = await buscarVideosYouTube(busca);
  else if (pediuDM) videos = await buscarVideosDailymotion(busca);
  else if (pediuVM) videos = await buscarVideosVimeo(busca);
  else videos = await buscarVideosTodosSites(busca);

  if (!videos.length && (pediuSoYT || pediuDM || pediuVM)) {
    videos = await buscarVideosTodosSites(busca);
  }

  if (videos.length) {
    const fontesUsadas = [...new Set(videos.map(v => v.fonte).filter(Boolean))];
    const listaLinks = videos.map((v, i) =>
      (i + 1) + ". [" + v.titulo + "](" + v.url + ")" + (v.fonte ? " — *" + v.fonte + "*" : "")
    ).join("\n");
    return {
      texto: "🎬 **Vídeos encontrados para “" + busca + "” (" + videos.length + " resultados" +
        (fontesUsadas.length ? " em " + fontesUsadas.join(", ") : "") + "):**\n\n" +
        listaLinks +
        "\n\n▶️ Toque em **Abrir e Assistir** nos cards abaixo para ver dentro do app com **qualidade, pular (-10s/+10s/+30s), velocidade e tela cheia**!",
      origem: "🎬 vídeos (" + (fontesUsadas.slice(0, 3).join(" • ") || "web") + ")",
      ultimoTema: "videos " + busca
    };
  }

  const urlBuscaYT = "https://www.youtube.com/results?search_query=" + encodeURIComponent(busca);
  const urlBuscaDM = "https://www.dailymotion.com/search/" + encodeURIComponent(busca);
  return {
    texto: "🎬 Não consegui extrair os vídeos individuais agora, mas aqui estão buscas diretas:\n\n" +
      "1. [Buscar “" + busca + "” no YouTube](" + urlBuscaYT + ")\n" +
      "2. [Buscar “" + busca + "” no Dailymotion](" + urlBuscaDM + ")",
    origem: "🎬 busca de vídeos",
    ultimoTema: "videos " + busca
  };
}

/* ================= 2. GITHUB BUSCADOR & LEITOR DE REPO ================= */

function getUltimoGH() {
  try { return JSON.parse(sessionStorage.getItem(K_GH_SEARCH) || "null"); } catch { return null; }
}
function setUltimoGH(dados) {
  try { sessionStorage.setItem(K_GH_SEARCH, JSON.stringify(dados)); } catch {}
}

async function lerArquivoGitHub(ownerRepo, path, branch = "main") {
  const url = "https://raw.githubusercontent.com/" + ownerRepo + "/" + encodeURIComponent(branch) + "/" + path.split("/").map(encodeURIComponent).join("/");
  const txt = await fetchText(url, 10000);
  if (!txt) return null;

  const nomeCurto = path.split("/").pop() || path;
  Mente.setTexto?.(nomeCurto, txt);

  const ext = (path.split(".").pop() || "txt").toLowerCase();
  const lang = /^(js|mjs|ts|py|html|css|json|sh|lua|md|yml|yaml|sql|java|c|cpp)$/.test(ext) ? ext : "txt";
  const corte = txt.slice(0, 12000);
  return {
    texto: "🐙 **Arquivo `" + path + "` de `" + ownerRepo + "`:**\n\n" +
      BT + lang + "\n" + corte + (txt.length > 12000 ? "\n// [... arquivo truncado em 12.000 caracteres na prévia; use “explica” ou “revisa”]" : "") + "\n" + BT +
      "\n\n🔗 [Ver completo no GitHub](https://github.com/" + ownerRepo + "/blob/" + branch + "/" + path + ")",
    origem: "🐙 GitHub código",
    ultimoTema: "github " + ownerRepo
  };
}

async function inspecionarRepoUrlGitHub(urlStr) {
  const mRepo = String(urlStr || "").match(/https?:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)(?:\/tree\/([^/?#\s]+)(?:\/([^?#\s]+))?)?/i);
  if (!mRepo || /\/blob\//i.test(urlStr)) return null;

  const ownerRepo = mRepo[1] + "/" + mRepo[2].replace(/\.git$/i, "");
  const branch = mRepo[3] || "";
  const subPath = mRepo[4] ? mRepo[4].split("/").filter(Boolean).map(encodeURIComponent).join("/") : "";

  const [info, tree] = await Promise.all([
    fetchJson("https://api.github.com/repos/" + ownerRepo, 8000),
    fetchJson("https://api.github.com/repos/" + ownerRepo + "/contents/" + subPath + (branch ? "?ref=" + encodeURIComponent(branch) : ""), 8000)
  ]);

  if (!info && !Array.isArray(tree)) return null;

  const branchReal = branch || info?.default_branch || "main";
  const arqs = Array.isArray(tree) ? tree : [];
  const nomes = arqs.slice(0, 24).map(x => (x.type === "dir" ? "📁 " : "📄 ") + "`" + x.name + "`");
  const apenasArqs = arqs.filter(x => x.type === "file");

  setUltimoGH({
    repos: [{ full_name: ownerRepo, html_url: "https://github.com/" + ownerRepo, default_branch: branchReal }],
    topRepo: ownerRepo,
    topBranch: branchReal,
    topFiles: apenasArqs
  });

  injetarCardsMidiaNoChat([{ kind: "github", titulo: "🐙 " + ownerRepo, url: "https://github.com/" + ownerRepo }]);

  return {
    texto:
      "🐙 **Repositório GitHub: `" + ownerRepo + "`" + (info?.language ? " (`" + info.language + "`)" : "") + "**\n" +
      (info?.description ? "📝 " + info.description + "\n" : "") +
      "⭐ " + (info?.stargazers_count ?? 0) + " estrelas • Branch: `" + branchReal + "` • Total na pasta: **" + arqs.length + " item(ns)**\n\n" +
      "**Arquivos encontrados:**\n" + (nomes.length ? nomes.join(" • ") : "Nenhum arquivo listado.") +
      (apenasArqs.length ? "\n\n💡 Diga **`abrir " + apenasArqs[0].name + "`** (ou o nome de qualquer arquivo acima) para eu ler o código aqui!" : ""),
    origem: "🐙 GitHub repositório",
    ultimoTema: "github " + ownerRepo
  };
}

async function tratarPedidoGitHub(s, t) {
  if (/https?:\/\/github\.com\//i.test(s) && !/\/blob\//i.test(s)) {
    const repoResp = await inspecionarRepoUrlGitHub(s);
    if (repoResp) return repoResp;
  }

  const ultimo = getUltimoGH();
  if (ultimo?.repos?.length) {
    const mAbrirArquivo = s.trim().match(/^(?:abre|abrir|ler|leia|ver|mostra|manda)\s+(?:o\s+)?(?:arquivo\s+|script\s+|m[oó]dulo\s+)?([a-zA-Z0-9._\/-]+)$/i);
    if (mAbrirArquivo && ultimo.topFiles?.length && (/\./.test(mAbrirArquivo[1]) || /^(?:readme|license|makefile|dockerfile)$/i.test(mAbrirArquivo[1]))) {
      const qNome = mAbrirArquivo[1].toLowerCase();
      const alvo = ultimo.topFiles.find(f => f.name.toLowerCase() === qNome) ||
        ultimo.topFiles.find(f => f.name.toLowerCase().includes(qNome));
      if (alvo) {
        const res = await lerArquivoGitHub(ultimo.topRepo, alvo.path, ultimo.topBranch);
        if (res) return res;
      }
    }
    const mNum = t.match(/^(?:abre|abrir|ver|mostra|inspeciona|arquivos do)\s+(?:o\s+)?(?:repo\s+|repositorio\s+)?([1-5])$/);
    if (mNum) {
      const repo = ultimo.repos[Number(mNum[1]) - 1];
      if (repo) {
        const tree = await fetchJson("https://api.github.com/repos/" + repo.full_name + "/contents", 8000);
        const arqs = Array.isArray(tree) ? tree.filter(x => x.type === "file").slice(0, 14) : [];
        setUltimoGH({ ...ultimo, topRepo: repo.full_name, topBranch: repo.default_branch, topFiles: arqs });
        injetarCardsMidiaNoChat([{ kind: "github", titulo: "🐙 " + repo.full_name, url: repo.html_url }]);
        return {
          texto: "🐙 **Arquivos de `" + repo.full_name + "`:**\n\n" +
            (arqs.length ? arqs.map(a => "• `" + a.name + "` (" + Math.max(1, Math.round((a.size || 0) / 1024)) + " KB)").join("\n") : "Sem arquivos listados na raiz.") +
            "\n\n🔗 [Abrir no GitHub](" + repo.html_url + ")\n💡 Diga o nome do arquivo (ex.: `abrir " + (arqs[0]?.name || "README.md") + "`) para eu ler o código aqui!",
          origem: "🐙 GitHub arquivos",
          ultimoTema: "github " + repo.full_name
        };
      }
    }
  }

  const ehGH = /\bgithub\b/.test(t) ||
    (/\b(script|modulo|repositorio|biblioteca)\b/.test(t) && /\b(abre|abrir|busca|buscar|procura|procurar|acha|achar|encontra)\b/.test(t) && /\b(github|repo|codigo aberto|open source)\b/.test(t));
  if (!ehGH) return null;

  let busca = String(s || "")
    .replace(/^\/?github\s*/i, "")
    .replace(/\b(?:no|o|do|pelo)\s+github\b/gi, " ")
    .replace(/\bgithub\b/gi, " ")
    .replace(/[?!.]+$/, "")
    .replace(/\s+/g, " ")
    .trim();

  for (let i = 0; i < 4; i++) {
    busca = busca.replace(/^(?:pode|consegue|me|abre|abrir|busca|buscar|procura|procurar|pesquisa|pesquisar|acha|achar|encontra|encontrar|manda|mandar|para|pra|ver|pegar|um|uma|uns|umas|algum|alguns|o|a|script|modulo|módulo|repositorio|repositório|codigo|código|projeto|sobre|de)\s+/i, "").trim();
  }

  if (!busca || /^(github|repositorio|repositório)$/i.test(busca)) {
    injetarCardsMidiaNoChat([{ kind: "github", titulo: "🐙 GitHub (Página Inicial)", url: "https://github.com" }]);
    return {
      texto: "🐙 Acesso ao **GitHub** abaixo! Para procurar scripts ou módulos, peça ex.: `procura no github script chatbot javascript`.",
      origem: "🐙 GitHub"
    };
  }

  const data = await fetchJson("https://api.github.com/search/repositories?q=" + encodeURIComponent(busca) + "&sort=stars&order=desc&per_page=5", 9000);
  const items = Array.isArray(data?.items) ? data.items : [];
  if (!items.length) {
    const urlGH = "https://github.com/search?q=" + encodeURIComponent(busca) + "&type=repositories";
    injetarCardsMidiaNoChat([{ kind: "github", titulo: "🐙 Buscar “" + busca + "” no GitHub", url: urlGH }]);
    return {
      texto: "🐙 Não achei repositórios com esse termo exato pela API, mas abri a [busca direta no GitHub para “" + busca + "”](" + urlGH + ")!",
      origem: "🐙 GitHub"
    };
  }

  const top = items[0];
  let topFiles = [];
  try {
    const tree = await fetchJson("https://api.github.com/repos/" + top.full_name + "/contents", 7000);
    if (Array.isArray(tree)) {
      topFiles = tree.filter(x => x.type === "file" && /\.(js|mjs|ts|py|html|css|sh|lua|json|md|txt|yml|yaml)$/i.test(x.name)).slice(0, 12);
    }
  } catch {}

  setUltimoGH({
    repos: items.map(r => ({ full_name: r.full_name, html_url: r.html_url, default_branch: r.default_branch || "main" })),
    topRepo: top.full_name,
    topBranch: top.default_branch || "main",
    topFiles
  });

  injetarCardsMidiaNoChat(items.slice(0, 3).map(r => ({
    kind: "github",
    titulo: "🐙 " + r.full_name + " (⭐ " + r.stargazers_count + ")",
    url: r.html_url
  })));

  const lista = items.map((r, i) =>
    "**" + (i + 1) + ". [" + r.full_name + "](" + r.html_url + ")** ⭐ " + r.stargazers_count +
    (r.language ? " • `" + r.language + "`" : "") +
    (r.description ? "\n   " + String(r.description).slice(0, 110) : "")
  ).join("\n\n");

  const scriptsPreview = topFiles.length
    ? "\n\n📂 **Arquivos/scripts em `" + top.full_name + "`:** " + topFiles.slice(0, 6).map(f => "`" + f.name + "`").join(", ") +
      "\n💡 Diga `abrir " + topFiles[0].name + "` (ou `abrir 2`) para ler o código direto no chat!"
    : "";

  return {
    texto: "🐙 **Repositórios e scripts no GitHub para “" + busca + "”:**\n\n" + lista + scriptsPreview,
    origem: "🐙 GitHub busca",
    ultimoTema: "github " + busca
  };
}

/* ================= 3. MÚSICAS, ÁUDIOS, FOTOS & VÍDEOS LIVRES ================= */

async function buscarFotosLivres(termo) {
  const out = [];
  const [ov, wm] = await Promise.allSettled([
    fetchJson("https://api.openverse.org/v1/images/?q=" + encodeURIComponent(termo) + "&page_size=5", 8000),
    fetchJson("https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({
      action: "query", generator: "search", gsrsearch: termo + " filetype:bitmap",
      gsrnamespace: "6", gsrlimit: "4", prop: "imageinfo", iiprop: "url|mime|size", iiurlwidth: "900", format: "json", origin: "*"
    }), 8000)
  ]);

  if (ov.status === "fulfilled" && Array.isArray(ov.value?.results)) {
    for (const r of ov.value.results) {
      if (!r?.url || !/^https?:\/\//i.test(r.url)) continue;
      const nome = String(r.title || termo).slice(0, 46);
      out.push({
        kind: "image",
        titulo: "🖼️ " + nome,
        url: r.thumbnail || r.url,
        pagina: r.foreign_landing_url || r.url,
        arquivo: nome.replace(/[^a-zA-Z0-9._-]/g, "_") + ".jpg"
      });
      if (out.length >= 2) break;
    }
  }

  if (wm.status === "fulfilled") {
    for (const pg of Object.values(wm.value?.query?.pages || {})) {
      const info = pg?.imageinfo?.[0];
      if (!info?.url || !/^image\/(jpeg|png|webp)$/i.test(info.mime || "")) continue;
      const ext = info.mime.includes("png") ? "png" : info.mime.includes("webp") ? "webp" : "jpg";
      const nome = String(pg.title || "foto").replace(/^File:/i, "").slice(0, 46);
      out.push({
        kind: "image",
        titulo: "🖼️ " + nome,
        url: info.thumburl || info.url,
        pagina: info.descriptionurl || info.url,
        arquivo: nome.replace(/[^a-zA-Z0-9._-]/g, "_") + "." + ext
      });
      if (out.length >= 3) break;
    }
  }
  return out.slice(0, 3);
}

async function buscarAudiosLivres(termo) {
  const itens = [];
  const [ov, ia, wm] = await Promise.allSettled([
    fetchJson("https://api.openverse.org/v1/audio/?q=" + encodeURIComponent(termo) + "&page_size=5", 8000),
    fetchJson("https://archive.org/advancedsearch.php?" + new URLSearchParams({
      q: "(" + termo + ") AND mediatype:audio", "fl[]": "identifier,title", "sort[]": "downloads desc", rows: "3", output: "json"
    }), 8000),
    fetchJson("https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({
      action: "query", generator: "search", gsrsearch: termo + " filetype:audio", gsrnamespace: "6", gsrlimit: "3", prop: "imageinfo", iiprop: "url|mime|size", format: "json", origin: "*"
    }), 8000)
  ]);

  if (ov.status === "fulfilled" && Array.isArray(ov.value?.results)) {
    for (const r of ov.value.results) {
      if (!r?.url || !/^https?:\/\//i.test(r.url)) continue;
      const titulo = String(r.title || termo).slice(0, 48);
      const ext = (r.url.match(/\.(mp3|ogg|wav|flac|m4a)(?:\?|$)/i) || ["", "mp3"])[1].toLowerCase();
      itens.push({
        kind: "audio",
        titulo: "🎵 " + titulo + (r.creator ? " — " + String(r.creator).slice(0, 20) : ""),
        url: r.url,
        pagina: r.foreign_landing_url || r.url,
        arquivo: titulo.replace(/[^a-zA-Z0-9._-]/g, "_") + "." + ext
      });
      if (itens.length >= 3) break;
    }
  }

  if (itens.length < 3 && ia.status === "fulfilled" && Array.isArray(ia.value?.response?.docs)) {
    await Promise.allSettled(ia.value.response.docs.slice(0, 2).map(async d => {
      const meta = await fetchJson("https://archive.org/metadata/" + encodeURIComponent(d.identifier), 7000);
      const arq = (meta?.files || []).find(f => /\.(mp3|ogg|wav)$/i.test(f.name || "") && Number(f.size || 0) > 1000 && Number(f.size || 0) < 12 * 1024 * 1024);
      if (!arq) return;
      const ext = (arq.name.match(/\.(mp3|ogg|wav)$/i) || ["", "mp3"])[1].toLowerCase();
      const titulo = String(d.title || d.identifier).slice(0, 48);
      itens.push({
        kind: "audio",
        titulo: "🎵 " + titulo,
        url: "https://archive.org/download/" + encodeURIComponent(d.identifier) + "/" + encodeURIComponent(arq.name),
        pagina: "https://archive.org/details/" + encodeURIComponent(d.identifier),
        arquivo: titulo.replace(/[^a-zA-Z0-9._-]/g, "_") + "." + ext
      });
    }));
  }

  if (itens.length < 3 && wm.status === "fulfilled") {
    for (const pg of Object.values(wm.value?.query?.pages || {})) {
      const info = pg?.imageinfo?.[0];
      if (!info?.url || !/audio|ogg/i.test(info.mime || "")) continue;
      const nomeLimpo = String(pg.title || "audio").replace(/^File:/i, "").slice(0, 48);
      itens.push({
        kind: "audio",
        titulo: "🔊 " + nomeLimpo,
        url: info.url,
        pagina: info.descriptionurl || info.url,
        arquivo: nomeLimpo.replace(/[^a-zA-Z0-9._-]/g, "_")
      });
      if (itens.length >= 3) break;
    }
  }

  return itens.slice(0, 3);
}

async function buscarVideosOuFilmesLivres(termo, ehFilme = false) {
  const itens = [];
  const ia = await fetchJson("https://archive.org/advancedsearch.php?" + new URLSearchParams({
    q: "(" + termo + ") AND mediatype:movies", "fl[]": "identifier,title,year", "sort[]": "downloads desc", rows: "6", output: "json"
  }), 9000);
  await Promise.allSettled((ia?.response?.docs || []).slice(0, 5).map(async d => {
    const meta = await fetchJson("https://archive.org/metadata/" + encodeURIComponent(d.identifier), 7000);
    const files = meta?.files || [];
    const arq = files.find(f => /\.(mp4|mov)$/i.test(f.name || "") && Number(f.size || 0) > 5000) ||
      files.find(f => /\.(webm|ogv)$/i.test(f.name || "") && Number(f.size || 0) > 5000);
    if (!arq) return;
    const ext = (arq.name.match(/\.(mp4|mov|ogv|webm)$/i) || ["", "mp4"])[1].toLowerCase();
    const titulo = String(d.title || d.identifier).slice(0, 56) + (d.year ? " (" + d.year + ")" : "");
    itens.push({
      kind: "video",
      fonte: "Archive.org",
      titulo: (ehFilme ? "🎬 " : "🎥 ") + titulo,
      url: "https://archive.org/download/" + encodeURIComponent(d.identifier) + "/" + encodeURIComponent(arq.name),
      pagina: "https://archive.org/details/" + encodeURIComponent(d.identifier),
      arquivo: titulo.replace(/[^a-zA-Z0-9._-]/g, "_") + "." + ext
    });
  }));
  return itens.slice(0, 5);
}

const FILMES_COMERCIAIS_RE = /\b(vingadores|avengers|homem aranha|spider man|batman|superman|avatar|titanic|deadpool|divertida mente|moana|frozen|harry potter|velozes e furiosos|john wick|interestelar|barbie|oppenheimer|coringa|joker|pantera negra|guardioes da galaxia|duna|wicked|gladiador|marvel|disney)\b/;

async function tratarPedidoMidiaBaixar(t, raw) {
  if (/\btorrent\b/i.test(t)) {
    return {
      texto: "⚖️ **Sobre torrents:**\n\n• **Não busco nem indico torrents piratas** de conteúdos protegidos.\n• Para **mídias livres e legais**, peça ex.: `baixar filme chaplin` ou `baixar musica lo-fi`!",
      origem: "⚖️ mídia legal"
    };
  }

  const querBaixar = /\b(baixa[r]?|abaixa[r]?|download|pegar|manda[r]?|envia[r]?)\b/i.test(t);
  const ehMidia = /\b(fotos?|imagens?|imagem|wallpaper|m[uú]sicas?|msc|[áa]udios?|sons?|som|v[íi]deos?|filmes?|funk|sertanejo|rap|trap|rock|pagode|eletr[oô]nica|lo-?fi|instrumental)\b/i.test(raw);
  if (!querBaixar || !ehMidia) return null;
  if (/\b(gta|minecraft|roblox|fortnite|free fire|app|aplicativo|pdf|apk|termux|whatsapp|insta)\b/i.test(t)) return null;

  let tipo = "musica";
  if (/\b(foto|fotos|imagem|imagens|wallpaper)\b/.test(t)) tipo = "imagem";
  else if (/\b(filme|filmes)\b/.test(t)) tipo = "filme";
  else if (/\b(video|videos)\b/.test(t) && !/\b(musica|som|audio)\b/.test(t)) tipo = "video";

  const termoBruto = String(raw || "")
    .replace(/^(?:(?:me|pode|quero|queria|consegue)\s+)*(?:como\s+|tem\s+como\s+|onde\s+)?(?:baixa[r]?|abaixa[r]?|fazer\s+download(?:\s+d[eoa]s?)?|download(?:\s+d[eoa]s?)?|manda[r]?|mande|pega[r]?|envia[r]?|envie)\s+/i, "")
    .replace(/\b(?:uma?|uns|umas|v[aá]rios|v[aá]rias|o|a|os|as|essa|esse)\s+(?:fotos?|imagens?|imagem|wallpaper|m[uú]sicas?|msc|[áa]udios?|sons?|v[íi]deos?|filmes?)\b/gi, "")
    .replace(/\b(?:fotos?|imagens?|m[uú]sicas?|[áa]udios?|v[íi]deos?|filmes?)\s+(?:d[eoa]s?|para|sobre|chamada|chamado)?\b/gi, "")
    .replace(/\b(?:por favor|pfv|pra mim|para mim|aqui|para baixar|pra baixar|gratis|de graca|em mp3|mp3)\b/gi, "")
    .replace(/^(?:d[eoa]s?|para)\s+/i, "")
    .replace(/[?!.]+$/, "")
    .trim();

  if (tipo === "imagem") {
    const busca = termoBruto || "natureza brasil";
    const fotos = await buscarFotosLivres(busca);
    if (fotos.length) {
      injetarCardsMidiaNoChat(fotos);
      return { texto: "🖼️ Encontrei **" + fotos.length + " foto(s) livres** para **“" + busca + "”**! Toque em **⬇️ Baixar** abaixo.", origem: "🖼️ fotos livres" };
    }
    return { texto: "🖼️ Não encontrei fotos livres para **“" + busca + "”** no Openverse/Wikimedia. Tente ex.: `baixar foto de leão` ou `baixar foto da lua`!", origem: "🖼️ fotos" };
  }

  if (tipo === "musica") {
    const busca = termoBruto || (t.match(/\b(funk|sertanejo|rap|trap|rock|pagode|eletronica|lofi|instrumental)\b/)?.[1] || "instrumental");
    const audios = await buscarAudiosLivres(busca);
    if (audios.length) {
      injetarCardsMidiaNoChat(audios);
      return {
        texto: "🎵 Encontrei **" + audios.length + " áudio(s)/música(s) livres (Creative Commons / Domínio Público)** para **“" + busca + "”**! Toque em **▶️ Ouvir aqui** ou **⬇️ Baixar** abaixo.",
        origem: "🎵 músicas & áudios livres",
        ultimoTema: "música " + busca
      };
    }

    const yt = await buscarVideosYouTube(busca + " musica oficial");
    if (yt.length) {
      return {
        texto: "🎵 **“" + busca + "”** não está em acervo livre para download direto (direitos autorais), mas encontrei no YouTube para você assistir e ouvir agora no Player:\n\n" +
          yt.slice(0, 4).map((v, i) => (i + 1) + ". [" + v.titulo + "](" + v.url + ")").join("\n"),
        origem: "🎵 música + YouTube",
        ultimoTema: "música " + busca
      };
    }
    return {
      texto: "🎵 Não achei áudios livres de **“" + busca + "”** para download direto. Para músicas comerciais offline, use **Spotify**, **YouTube Music** ou **Deezer**.",
      origem: "🎵 música"
    };
  }

  const ehFilme = tipo === "filme";
  if (ehFilme && !termoBruto) return { texto: "🎬 Qual filme você procura? Para clássicos em domínio público peça ex.: `baixar filme chaplin`.", origem: "🎬 filmes" };
  if (ehFilme && FILMES_COMERCIAIS_RE.test(norm(termoBruto))) {
    return { texto: "🎬 **“" + termoBruto + "”** é protegido por direitos autorais — disponível oficialmente em **Disney+**, **Netflix**, **Prime Video**, **Max** ou **YouTube Filmes**.", origem: "🎬 filmes" };
  }
  const buscaVid = termoBruto || "natureza espaco";
  const videos = await buscarVideosTodosSites(buscaVid);
  if (videos.length) {
    return {
      texto: (ehFilme ? "🎬" : "🎥") + " **Vídeos encontrados para “" + buscaVid + "” (" + videos.length + " resultados):**\n\n" +
        videos.map((v, i) => (i + 1) + ". [" + v.titulo + "](" + v.url + ")" + (v.fonte ? " — *" + v.fonte + "*" : "")).join("\n") +
        "\n\n▶️ Toque em **Abrir e Assistir** nos cards abaixo para ver dentro do app com **qualidade, pular e tela cheia**!",
      origem: ehFilme ? "🎬 filmes & vídeos" : "🎥 vídeos multi-sites"
    };
  }
  return { texto: (ehFilme ? "🎬" : "🎥") + " Não encontrei vídeos para **“" + buscaVid + "”** no momento.", origem: ehFilme ? "🎬 filmes" : "🎥 vídeos" };
}

async function handle(raw) {
  const s = String(raw || "").trim();
  if (!s || s.length > 500) return null;
  const t = norm(s);
  if (!t) return null;

  const gh = await tratarPedidoGitHub(s, t);
  if (gh) return gh;

  const yt = await tratarPedidoYouTube(s, t);
  if (yt) return yt;

  const midia = await tratarPedidoMidiaBaixar(t, s);
  if (midia) return midia;

  return null;
}

export const BuscadorMidiaGithub = {
  handle,
  buscarVideosYouTube,
  buscarVideosTodosSites,
  tratarPedidoGitHub,
  tratarPedidoYouTube,
  tratarPedidoMidiaBaixar,
  injetarCardsMidiaNoChat
};
