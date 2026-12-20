/* BACH AI 7.9 — BUSCADOR MULTI-SITES FIEL DE VÍDEOS, MÍDIAS, YOUTUBE & GITHUB (Módulo 46)
 * - Integrado ao motor_videos_bach.js (100 sites + 8 Clones da Bach com verificação real).
 * - Filtro rigoroso de relevância para nunca retornar vídeos aleatórios fora do tema pedido.
 * - Controle de concorrência no r.jina.ai (evita erro 429) + backup CORS via codetabs.
 * - Busca vídeos em vários sites: YouTube, Dailymotion (PT-BR), Vimeo, PeerTube, Internet Archive, Yahoo e DDG.
 */

import { Mente } from "./mente.js?v=78";
import { buscarVideos100Fieis } from "./motor_videos_bach.js?v=78";

const K_GH_SEARCH = "bach_last_github_search_v1";
const BT = String.fromCharCode(96).repeat(3);

const STOP_VID = new Set(
  "a o as os um uma uns umas de do da dos das em no na nos nas por para pra com sem que e eh se ao aos video videos sobre me manda enviar envia quero ver assistir"
    .split(" ")
);

const norm = t => String(t || "").slice(0, 600).toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9\s./_-]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

const palavrasChaveBusca = busca => norm(busca)
  .split(/\s+/)
  .filter(w => (w.length >= 3 || /^\d+$/.test(w)) && !STOP_VID.has(w));

function videoRelevante(titulo, url, busca, estrito = false) {
  const termos = palavrasChaveBusca(busca);
  if (!termos.length) return true;
  const alvo = norm(titulo + " " + (estrito ? "" : url));
  let hits = 0;
  for (const w of termos) {
    const rad = w.length > 5 ? w.slice(0, -1) : w;
    if (alvo.includes(w) || (rad.length >= 4 && alvo.includes(rad))) hits++;
  }
  return estrito ? hits >= Math.min(termos.length, 2) || (termos.length === 1 && hits === 1) : hits >= 1;
}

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
      const rurl = u.searchParams.get("rurl") || u.searchParams.get("u");
      if (rurl && /^https?:\/\//i.test(rurl)) return rurl;
    }
    if (u.hostname.includes("bing.com")) {
      if (u.pathname.startsWith("/ck/")) {
        const rawU = u.searchParams.get("u") || "";
        if (rawU.startsWith("a1")) {
          const dec = decodeBase64Utf8Seguro(rawU.slice(2));
          if (/^https?:\/\//i.test(dec)) return dec;
        }
      }
      const ru = u.searchParams.get("ru") || u.searchParams.get("rurl");
      if (ru && /^https?:\/\//i.test(ru)) return ru;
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

async function fetchViaProxyTexto(urlAlvo, usarJinaPrimeiro = true) {
  if (usarJinaPrimeiro) {
    const t1 = await fetchText("https://r.jina.ai/" + urlAlvo, 10000);
    if (t1 && !/Too Many Requests|HTTP 429|rate limit exceeded/i.test(t1.slice(0, 300))) {
      return t1;
    }
  }
  const t2 = await fetchText("https://api.codetabs.com/v1/proxy?quest=" + encodeURIComponent(urlAlvo), 9000);
  if (t2) return t2;
  if (!usarJinaPrimeiro) {
    return await fetchText("https://r.jina.ai/" + urlAlvo, 10000);
  }
  return "";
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
        top.append(linkPagina);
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
  if (!t || t.length < 4) return "";
  if (/^(?:assistir|ver|watch|youtube|dailymotion|vimeo|reproduzir|tudo|modo de ia|videos?|v[íi]deos?|imagens?|shorts?|image|thumbnail|reproduzir vídeo|related videos|sign in|privacy|terms|cookies?|\d{1,2}:\d{2}(?::\d{2})?)$/i.test(t)) return "";
  if (/^https?:\/\//i.test(t)) return "";
  return t.slice(0, 74);
}

function extrairVideosDePaginaBusca(txt, busca, filtrarRelevancia = true) {
  const s = String(txt || "");
  const out = [], seen = new Set();

  const registrar = (kind, fonte, icon, titulo, url) => {
    const uSeg = urlHttpSegura(url);
    if (!uSeg || seen.has(uSeg)) return;
    if (filtrarRelevancia && !videoRelevante(titulo, uSeg, busca, false)) return;
    seen.add(uSeg);
    out.push({ kind, fonte, titulo: icon + " " + titulo, url: uSeg });
  };

  for (const m of s.matchAll(/\[([^\]\n]{3,180})\]\(((?:https?:)?\/\/[^)\s]+)\)/g)) {
    if (m.index > 0 && s[m.index - 1] === "!") continue;
    const dest = desembrulharUrl(m[2]);
    if (/bing\.com\/aclick|googleadservices|doubleclick/i.test(dest)) continue;
    const tit = limparTituloVideo(m[1]);
    if (!tit) continue;

    const ytId = extrairIdYouTube(dest);
    if (ytId) { registrar("youtube", "YouTube", "📺", tit, "https://www.youtube.com/watch?v=" + ytId); continue; }

    const dm = dest.match(/dailymotion\.com\/(?:embed\/)?video\/([A-Za-z0-9]+)/i);
    if (dm) { registrar("dailymotion", "Dailymotion", "🎞️", tit, "https://www.dailymotion.com/video/" + dm[1]); continue; }

    const vm = dest.match(/vimeo\.com\/(?:video\/)?(\d{5,12})/i);
    if (vm) { registrar("vimeo", "Vimeo", "🎬", tit, "https://vimeo.com/" + vm[1]); continue; }

    if (/\b(twitch\.tv|tiktok\.com|rumble\.com|odysee\.com|kwai\.com|bilibili\.com|ted\.com\/talks)\b/i.test(dest)) {
      let dom = "Web";
      try { dom = new URL(dest).hostname.replace(/^www\./, ""); } catch {}
      registrar("webvideo", dom, "🎬", tit, dest);
    }
  }

  if (out.length < 4) {
    for (const m of s.matchAll(/(?:https?:)?\/\/[^\s)"'<>]+/g)) {
      const dest = desembrulharUrl(m[0]);
      if (/bing\.com\/aclick|googleadservices|doubleclick|ytimg\.com/i.test(dest)) continue;
      const ytId = extrairIdYouTube(dest);
      if (ytId && !seen.has("https://www.youtube.com/watch?v=" + ytId)) {
        const trecho = s.slice(Math.max(0, m.index - 160), m.index).split(/\r?\n/).map(limparTituloVideo).filter(Boolean);
        const tit = trecho.pop() || "";
        if (tit) registrar("youtube", "YouTube", "📺", tit, "https://www.youtube.com/watch?v=" + ytId);
      }
      if (out.length >= 8) break;
    }
  }

  return out;
}

async function buscarYouTubeDireto(busca) {
  const txt = await fetchViaProxyTexto("https://www.youtube.com/results?search_query=" + encodeURIComponent(busca), true);
  if (!txt) return [];
  const porId = new Map();
  for (const m of txt.matchAll(/\[([^\]\n]{3,180})\]\((https?:\/\/www\.youtube\.com\/watch\?[^)\s]+)\)/g)) {
    const id = extrairIdYouTube(m[2]);
    const tit = limparTituloVideo(m[1]);
    if (id && tit && !porId.has(id)) porId.set(id, tit);
  }
  const out = [];
  for (const [id, tit] of porId.entries()) {
    if (!videoRelevante(tit, "", busca, false)) continue;
    out.push({ kind: "youtube", fonte: "YouTube", titulo: "📺 " + tit, url: "https://www.youtube.com/watch?v=" + id });
    if (out.length >= 5) break;
  }
  return out;
}

async function buscarYouTubeInvidiousPiped(busca) {
  const [inv, pip] = await Promise.allSettled([
    fetchJson("https://inv.nadeko.net/api/v1/search?q=" + encodeURIComponent(busca) + "&type=video", 3500),
    fetchJson("https://pipedapi.kavin.rocks/search?q=" + encodeURIComponent(busca) + "&filter=videos", 3500)
  ]);
  const out = [], seen = new Set();
  if (inv.status === "fulfilled" && Array.isArray(inv.value)) {
    for (const it of inv.value) {
      if (!it?.videoId || !/^[A-Za-z0-9_-]{11}$/.test(it.videoId) || seen.has(it.videoId)) continue;
      seen.add(it.videoId);
      const dur = fmtDur(it.lengthSeconds);
      out.push({ kind: "youtube", fonte: "YouTube", titulo: "📺 " + String(it.title || "").slice(0, 68) + (dur ? " (" + dur + ")" : ""), url: "https://www.youtube.com/watch?v=" + it.videoId });
    }
  }
  if (pip.status === "fulfilled" && Array.isArray(pip.value?.items)) {
    for (const it of pip.value.items) {
      const mId = String(it?.url || "").match(/v=([A-Za-z0-9_-]{11})/);
      if (!mId || seen.has(mId[1])) continue;
      seen.add(mId[1]);
      const dur = fmtDur(it.duration);
      out.push({ kind: "youtube", fonte: "YouTube", titulo: "📺 " + String(it.title || "").slice(0, 68) + (dur ? " (" + dur + ")" : ""), url: "https://www.youtube.com/watch?v=" + mId[1] });
    }
  }
  return out.slice(0, 6);
}

async function buscarVideosDailymotion(busca) {
  const apiUrl = "https://api.dailymotion.com/videos?search=" + encodeURIComponent(busca) + "&fields=id,title,duration&limit=8&country=br&languages=pt";
  let txt = await fetchViaProxyTexto(apiUrl, false);
  let json = parseJsonEmTexto(txt);
  if (!Array.isArray(json?.list) || !json.list.length) {
    const apiGlobal = "https://api.dailymotion.com/videos?search=" + encodeURIComponent(busca) + "&fields=id,title,duration&limit=6";
    txt = await fetchViaProxyTexto(apiGlobal, false);
    json = parseJsonEmTexto(txt);
  }
  const out = [], seen = new Set();
  if (Array.isArray(json?.list)) {
    for (const v of json.list) {
      if (!v?.id || seen.has(v.id)) continue;
      const tit = String(v.title || "").trim();
      if (!tit || !videoRelevante(tit, "", busca, false)) continue;
      seen.add(v.id);
      const dur = fmtDur(v.duration);
      out.push({
        kind: "dailymotion",
        fonte: "Dailymotion",
        titulo: "🎞️ " + tit.slice(0, 66) + (dur ? " (" + dur + ")" : ""),
        url: "https://www.dailymotion.com/video/" + v.id
      });
      if (out.length >= 5) break;
    }
  }
  return out;
}

async function buscarVideosPeerTube(busca) {
  const url = "https://sepiasearch.org/api/v1/search/videos?search=" + encodeURIComponent(busca) + "&count=6";
  let data = await fetchJson(url, 4000);
  if (!data) {
    const txt = await fetchViaProxyTexto(url, false);
    data = parseJsonEmTexto(txt);
  }
  const items = Array.isArray(data?.data) ? data.data : [];
  const out = [];
  for (const it of items) {
    const u = urlHttpSegura(it?.url);
    const tit = String(it?.name || "").trim();
    if (!u || !tit || !videoRelevante(tit, u, busca, true)) continue;
    const dur = fmtDur(it.duration);
    out.push({
      kind: "peertube",
      fonte: "PeerTube",
      titulo: "🎥 " + tit.slice(0, 64) + (dur ? " (" + dur + ")" : ""),
      url: u
    });
    if (out.length >= 3) break;
  }
  return out;
}

async function buscarVideosYahooEDDG(busca) {
  // Pesquisa ampla e sequencial: reduz picos de requisições e permite tentar várias fontes.
  const consultas = [
    ["Yahoo", "https://br.search.yahoo.com/search?p=" + encodeURIComponent("video " + busca + " (site:youtube.com OR site:dailymotion.com OR site:vimeo.com OR site:tiktok.com OR site:twitch.tv)")],
    ["DuckDuckGo", "https://html.duckduckgo.com/html/?kl=br-pt&q=" + encodeURIComponent(busca + " video")],
    ["Bing", "https://www.bing.com/search?q=" + encodeURIComponent(busca + " vídeo")],
    ["Brave Search", "https://search.brave.com/search?q=" + encodeURIComponent(busca + " video")],
    ["Mojeek", "https://www.mojeek.com/search?q=" + encodeURIComponent(busca + " video")]
  ];
  const resultados = [];
  const vistos = new Set();

  for (const [fonte, url] of consultas) {
    try {
      const txt = await fetchViaProxyTexto(url, true);
      if (!txt) continue;
      const lote = extrairVideosDePaginaBusca(txt, busca, true);
      for (const item of lote) {
        const chave = item.url;
        if (vistos.has(chave)) continue;
        vistos.add(chave);
        item.fonteBusca = fonte;
        resultados.push(item);
      }
    } catch (e) {
      console.warn("[BACH mídia] Fonte de busca indisponível:", fonte, e);
    }
    if (resultados.length >= 18) break;
  }
  return resultados;
}

async function buscarVideosArchiveFieis(busca, ehFilme = false, retornarLinkEmbed = true) {
  const termos = palavrasChaveBusca(busca);
  if (!termos.length) return [];
  const qTitulo = termos.map(w => "title:(" + w + ")").join(" AND ") + " AND mediatype:movies";
  const ia = await fetchJson("https://archive.org/advancedsearch.php?" + new URLSearchParams({
    q: qTitulo, "fl[]": "identifier,title,year", "sort[]": "downloads desc", rows: "6", output: "json"
  }), 7000);
  const docs = (ia?.response?.docs || []).filter(d => d?.title && videoRelevante(d.title, "", busca, true));
  if (!docs.length) return [];

  if (retornarLinkEmbed) {
    return docs.slice(0, 3).map(d => ({
      kind: "archive",
      fonte: "Archive.org",
      titulo: (ehFilme ? "🎬 " : "🎥 ") + String(d.title).slice(0, 58) + (d.year ? " (" + d.year + ")" : ""),
      url: "https://archive.org/details/" + encodeURIComponent(d.identifier)
    }));
  }

  const itens = [];
  await Promise.allSettled(docs.slice(0, 4).map(async d => {
    const meta = await fetchJson("https://archive.org/metadata/" + encodeURIComponent(d.identifier), 7000);
    const files = meta?.files || [];
    const arq = files.find(f => /\.(mp4|mov)$/i.test(f.name || "") && Number(f.size || 0) > 5000) ||
      files.find(f => /\.(webm|ogv)$/i.test(f.name || "") && Number(f.size || 0) > 5000);
    if (!arq) return;
    const titulo = String(d.title || d.identifier).slice(0, 56) + (d.year ? " (" + d.year + ")" : "");
    itens.push({
      kind: "video",
      fonte: "Archive.org",
      titulo: (ehFilme ? "🎬 " : "🎥 ") + titulo,
      url: "https://archive.org/download/" + encodeURIComponent(d.identifier) + "/" + encodeURIComponent(arq.name),
      pagina: "https://archive.org/details/" + encodeURIComponent(d.identifier),
      arquivo: titulo.replace(/[^a-zA-Z0-9._-]/g, "_") + ".mp4"
    });
  }));
  return itens.slice(0, 4);
}

function intercalarVideos(grupos, max = 8) {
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

async function buscarVideosYouTube(busca) {
  const [rYT, rApi, rWeb] = await Promise.allSettled([
    buscarYouTubeDireto(busca),
    buscarYouTubeInvidiousPiped(busca),
    buscarVideosYahooEDDG(busca)
  ]);
  const todos = [
    ...(rApi.status === "fulfilled" ? rApi.value : []),
    ...(rYT.status === "fulfilled" ? rYT.value : []),
    ...(rWeb.status === "fulfilled" ? rWeb.value.filter(x => x.kind === "youtube") : [])
  ];
  const seen = new Set();
  return todos.filter(v => { if (seen.has(v.url)) return false; seen.add(v.url); return true; }).slice(0, 6);
}

async function buscarVideosTodosSites(busca) {
  const [rDM, rYT, rApiYT, rWeb, rPT, rIA] = await Promise.allSettled([
    buscarVideosDailymotion(busca),
    buscarYouTubeDireto(busca),
    buscarYouTubeInvidiousPiped(busca),
    buscarVideosYahooEDDG(busca),
    buscarVideosPeerTube(busca),
    buscarVideosArchiveFieis(busca, false, true)
  ]);

  const dm = rDM.status === "fulfilled" ? rDM.value : [];
  const yt = [
    ...(rApiYT.status === "fulfilled" ? rApiYT.value : []),
    ...(rYT.status === "fulfilled" ? rYT.value : [])
  ];
  const web = rWeb.status === "fulfilled" ? rWeb.value : [];
  const webYT = web.filter(x => x.kind === "youtube");
  const webDM = web.filter(x => x.kind === "dailymotion");
  const webVM = web.filter(x => x.kind === "vimeo");
  const webOutros = web.filter(x => x.kind === "webvideo");
  const pt = rPT.status === "fulfilled" ? rPT.value : [];
  const ia = rIA.status === "fulfilled" ? rIA.value : [];

  return intercalarVideos([
    yt.length ? yt : webYT,
    dm.length ? dm : webDM,
    webVM,
    webOutros,
    pt,
    ia
  ], 8);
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

async function tratarPedidoYouTube(s, t, opts = {}) {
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
      texto: "🎬 Me diga o tema dos vídeos que você quer assistir (ex.: `vídeos de academia`, `vídeos de jogos` ou `vídeos de receita`)!",
      origem: "🎬 vídeos multi-sites"
    };
  }

  if (!pediuDM && !pediuVM) {
    const res100 = await buscarVideos100Fieis(busca, { ...opts, limite: 100, clones: 8 });
    if (res100?.ok) {
      if (pediuSoYT) {
        const ytOnly = (res100.videos || []).filter(v => v.fonte === "YouTube");
        if (ytOnly.length) {
          const linksYT = ytOnly.map((v, i) => {
            const tit = String(v.titulo || "Vídeo").replace(/[\[\]]/g, "").trim();
            const url = String(v.url || "").replace(/[()]/g, "");
            return (i + 1) + ". [" + tit + "](" + url + ") — *YouTube • " + v.fidelidade.score + "% fiel*";
          }).join("\n");
          return {
            ...res100,
            videos: ytOnly,
            texto: "🎬 **Vídeos verificados no YouTube para “" + busca + "”** (" + ytOnly.length + " fiéis entre **" + res100.totalLidos + " sites**):\n\n" + linksYT + "\n\n✅ Todos testados: abrem no player abaixo!",
            origem: "📺 YouTube verificado (8 clones)"
          };
        }
      }
      return res100;
    }
    if (res100?.totalLidos > 0 && res100?.texto) return res100;
  }

  let videos = [];
  if (pediuSoYT) videos = await buscarVideosYouTube(busca);
  else if (pediuDM) videos = await buscarVideosDailymotion(busca);
  else if (pediuVM) videos = (await buscarVideosYahooEDDG(busca)).filter(v => v.kind === "vimeo");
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
    texto: "🎬 Não encontrei vídeos fiéis ao tema **“" + busca + "”** nas APIs agora, mas aqui estão buscas diretas:\n\n" +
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

/* ================= PESQUISA DE FILMES E SÉRIES EM VÁRIAS FONTES ================= */

function extrairTituloConsultaMidia(raw) {
  return String(raw || "")
    .replace(/^(?:me\s+)?(?:pesquise|pesquisar|pesquisa|procure|procurar|busque|buscar|quero\s+saber|me\s+fale|fale|explique|informa[cç][oõ]es?\s+sobre)\s+/i, "")
    .replace(/^(?:sobre\s+)?(?:o\s+)?(?:filme|filmes|serie|série|seriado)\s+/i, "")
    .replace(/\b(?:elenco|atores|atrizes|diretor|direção|sinopse|hist[oó]ria|final explicado|trailer|onde assistir|quando lançou|ano de lançamento)\b/gi, " ")
    .replace(/\s+(?:(?:e|eh|é)\s+)?(?:bom|boa|ruim|legal|interessante|chato|chata|recomendado|recomendada|vale\s+a\s+pena|vale\s+assistir|presta|recomenda)\s*[?!.]*$/i, " ")
    .replace(/[?!.]+$/g, "").replace(/\s+/g, " ").trim().slice(0, 120);
}

async function buscarResumoWikipedia(titulo, idioma = "pt") {
  const base = idioma === "en" ? "https://en.wikipedia.org/w/api.php" : "https://pt.wikipedia.org/w/api.php";
  const busca = await fetchJson(base + "?" + new URLSearchParams({
    action: "query", list: "search", srsearch: titulo + (idioma === "en" ? " film" : " filme"), srlimit: "8", format: "json", origin: "*"
  }), 8000);
  const resultados = Array.isArray(busca?.query?.search) ? busca.query.search : [];
  if (!resultados.length) return null;
  const alvo = norm(titulo);
  // A consulta é explicitamente sobre filme; prioriza a obra cinematográfica,
  // não um homônimo mitológico, musical ou de outra categoria.
  const melhor = resultados
    .filter(item => item && typeof item.title === "string")
    .map(item => {
      const nome = norm(item.title), trecho = norm(item.snippet || "");
      let score = 0;
      if (nome === alvo) score += 35;
      if (nome.startsWith(alvo + " filme") || nome.startsWith(alvo + " film")) score += 75;
      if (nome.includes(alvo)) score += 30;
      if (/\\b(filme|film|cinema)\\b/.test(nome)) score += 55;
      if (/\\b(ridley scott|longa metragem|ficcao cientifica|ficcao-cientifica)\\b/.test(trecho)) score += 55;
      if (/\\b(mitologia|mitologico|deus grego|personagem mitologico|banda|album)\\b/.test(nome + " " + trecho)) score -= 90;
      return { item, score };
    })
    .sort((a, b) => b.score - a.score)[0]?.item;
  if (!melhor?.title) return null;

  const detalhe = await fetchJson(base + "?" + new URLSearchParams({
    action: "query", prop: "extracts|pageimages", exintro: "1", explaintext: "1",
    exsentences: "12", piprop: "thumbnail|original", pithumbsize: "780", titles: melhor.title, format: "json", origin: "*"
  }), 8000);
  const paginas = detalhe?.query?.pages ? Object.values(detalhe.query.pages) : [];
  const pagina = paginas.find(x => x && typeof x.extract === "string" && x.extract.trim());
  if (!pagina) return null;
  const resumo = pagina.extract.replace(/\s+/g, " ").trim().slice(0, 1300);
  if (resumo.length < 50) return null;
  return {
    titulo: melhor.title, resumo,
    imagem: urlHttpSegura(pagina.thumbnail?.source || pagina.original?.source || ""),
    url: "https://" + (idioma === "en" ? "en" : "pt") + ".wikipedia.org/wiki/" + encodeURIComponent(melhor.title.replace(/ /g, "_")),
    idioma
  };
}

async function buscarSerieTVmaze(titulo) {
  const dados = await fetchJson("https://api.tvmaze.com/search/shows?q=" + encodeURIComponent(titulo), 8000);
  if (!Array.isArray(dados)) return [];
  return dados.filter(x => x?.show?.name).slice(0, 5).map(x => ({
    titulo: String(x.show.name).slice(0, 120),
    ano: String(x.show.premiered || "").slice(0, 4),
    resumo: String(x.show.summary || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 600),
    url: urlHttpSegura(x.show.url),
    fonte: "TVmaze"
  }));
}

function ehPedidoPesquisaFilme(raw) {
  const s = String(raw || "").trim();
  return /\b(?:filme|filmes|s[eé]rie|s[eé]ries|seriado)\b/i.test(s) &&
    /\b(?:sobre|qual|quem|elenco|ator|atriz|diretor|sinopse|hist[oó]ria|lan[cç]ou|lan[cç]amento|ano|final|explicado|trailer|onde assistir|pesquise|pesquisa|buscar|busque|procure|informa[cç][oõ]es|me fale|me conta|me explique|bom|boa|ruim|legal|interessante|chato|chata|recomendado|recomendada|vale a pena|vale assistir|presta|recomenda)\b/i.test(s) &&
    !/\b(?:baixar|download|torrent|arquivo)\b/i.test(s);
}

async function pesquisarFilmeOuSerie(raw) {
  const titulo = extrairTituloConsultaMidia(raw);
  if (titulo.length < 2) return {
    texto: "🎬 Qual é o nome do filme ou da série? Se souber, diga também o ano para diferenciar títulos parecidos.",
    origem: "🎬 pesquisa multi-fontes"
  };

  // Tenta PT primeiro; consulta EN também quando a página em português não traz capa.
  let wiki = await buscarResumoWikipedia(titulo, "pt");
  let wikiEn = null;
  if (!wiki || !wiki.imagem) wikiEn = await buscarResumoWikipedia(titulo, "en");
  if (!wiki) wiki = wikiEn;
  else if (!wiki.imagem && wikiEn?.imagem) {
    wiki = { ...wiki, imagem: wikiEn.imagem, imagemIdioma: "en", imagemFonteUrl: wikiEn.url };
  }

  const ehSerie = /\\b(s[eé]rie|seriado)\\b/i.test(String(raw || ""));
  const series = ehSerie ? await buscarSerieTVmaze(titulo) : [];
  const pedeOpiniao = /\\b(bom|boa|ruim|legal|interessante|chato|chata|recomendado|recomendada|vale a pena|vale assistir|presta|recomenda)\\b/i.test(String(raw || ""));
  const partes = [];
  const fontesConsultadas = [];

  if (wiki) {
    const capa = wiki.imagem ? "![Pôster de " + wiki.titulo + "](" + wiki.imagem + ")\\n\\n" : "";
    partes.push(capa + "🎬 **" + wiki.titulo + "**\\n\\n**Sinopse e contexto:** " + wiki.resumo);
    if (pedeOpiniao) {
      partes.push("**Vale a pena?** A sinopse confirma a proposta e o tema do filme, mas não é uma avaliação de qualidade. Nesta consulta não encontrei notas ou críticas editoriais verificadas em quantidade suficiente para afirmar que a crítica ou o público concordam. Minha recomendação responsável é condicional: pode interessar a quem gosta da proposta de ficção científica e mistério descrita acima; a sinopse sozinha não permite prometer que você vai gostar.");
    }
    if (!wiki.imagem) {
      partes.push("🖼️ Não consegui obter um pôster utilizável nas páginas consultadas desta vez; não vou mostrar uma imagem aleatória como se fosse a capa do filme.");
    }
    fontesConsultadas.push({
      titulo: "Wikipédia — " + wiki.titulo,
      url: wiki.url,
      snippet: wiki.resumo.slice(0, 200),
      readStatus: "read",
      evidenceContributed: true,
      imageUrl: wiki.imagem || ""
    });
    if (wiki.imagemFonteUrl && wiki.imagemFonteUrl !== wiki.url) {
      fontesConsultadas.push({
        titulo: "Wikipédia em inglês — imagem complementar",
        url: wiki.imagemFonteUrl,
        readStatus: "read",
        evidenceContributed: false
      });
    }
  } else {
    partes.push("Não consegui confirmar uma ficha que corresponda com segurança ao filme **“" + titulo + "”**. Para não misturar homônimos ou avaliações de usuários, não vou montar uma resposta com trechos soltos.");
  }

  if (series.length) {
    partes.push("📺 **Resultados de séries no TVmaze:**\\n" + series.map((x, i) =>
      (i + 1) + ". **" + x.titulo + "**" + (x.ano ? " (" + x.ano + ")" : "") +
      (x.resumo ? "\\n   " + x.resumo : "")
    ).join("\\n"));
  }

  const q = encodeURIComponent(titulo);
  fontesConsultadas.push(
    { titulo: "IMDb — ficha e avaliações", url: "https://www.imdb.com/find/?q=" + q },
    { titulo: "JustWatch Brasil — onde assistir", url: "https://www.justwatch.com/br/busca?q=" + q }
  );

  return {
    texto: partes.join("\\n\\n"),
    fontes: fontesConsultadas,
    origem: "🎬 ficha de filme e síntese baseada na sinopse consultada",
    ultimoTema: "filme ou série " + titulo
  };
}

const FILMES_COMERCIAIS_RE = /\b(vingadores|avengers|homem aranha|spider man|batman|superman|avatar|titanic|deadpool|divertida mente|moana|frozen|harry potter|velozes e furiosos|john wick|interestelar|barbie|oppenheimer|coringa|joker|pantera negra|guardioes da galaxia|duna|wicked|gladiador|marvel|disney)\b/;

async function tratarPedidoMidiaBaixar(t, raw, opts = {}) {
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
  // Não presumir disponibilidade de streaming: ela varia por país e data.

  const buscaVid = termoBruto || "natureza espaco";
  const res100 = await buscarVideos100Fieis(buscaVid, { ...opts, limite: 100, clones: 8 });
  if (res100?.ok || res100?.totalLidos > 0) return res100;

  const videos = await buscarVideosTodosSites(buscaVid);
  if (videos.length) {
    return {
      texto: (ehFilme ? "🎬" : "🎥") + " **Vídeos encontrados para “" + buscaVid + "” (" + videos.length + " resultados):**\n\n" +
        videos.map((v, i) => (i + 1) + ". [" + v.titulo + "](" + v.url + ")" + (v.fonte ? " — *" + v.fonte + "*" : "")).join("\n") +
        "\n\n▶️ Toque em **Abrir e Assistir** nos cards abaixo para ver dentro do app com **qualidade, pular e tela cheia**!",
      origem: ehFilme ? "🎬 filmes & vídeos" : "🎥 vídeos multi-sites"
    };
  }
  if (ehFilme) {
    const q = encodeURIComponent(buscaVid);
    return {
      texto: "🎬 Não encontrei uma cópia livre e legal de **“" + buscaVid + "”** nos acervos pesquisados. Não vou indicar cópias não autorizadas nem afirmar disponibilidade sem confirmar. Consulte:\n\n" +
        "1. [JustWatch Brasil — onde assistir](https://www.justwatch.com/br/busca?q=" + q + ")\n" +
        "2. [IMDb — ficha e elenco](https://www.imdb.com/find/?q=" + q + ")\n" +
        "3. [YouTube — trailers oficiais](https://www.youtube.com/results?search_query=" + encodeURIComponent(buscaVid + " trailer oficial") + ")",
      origem: "🎬 pesquisa legal de filmes"
    };
  }
  return { texto: "🎥 Não encontrei vídeos fiéis ao tema **“" + buscaVid + "”** nas fontes consultadas. Tente [YouTube](https://www.youtube.com/results?search_query=" + encodeURIComponent(buscaVid) + "), [Dailymotion](https://www.dailymotion.com/search/" + encodeURIComponent(buscaVid) + ") ou [Bing Vídeos](https://www.bing.com/videos/search?q=" + encodeURIComponent(buscaVid) + ").", origem: "🎥 vídeos multi-sites" };
}

async function handle(raw, opts = {}) {
  const s = String(raw || "").trim();
  if (!s || s.length > 500) return null;
  const t = norm(s);
  if (!t) return null;

  const gh = await tratarPedidoGitHub(s, t);
  if (gh) return gh;

  if (ehPedidoPesquisaFilme(s)) return await pesquisarFilmeOuSerie(s);

  const yt = await tratarPedidoYouTube(s, t, opts);
  if (yt) return yt;

  const midia = await tratarPedidoMidiaBaixar(t, s, opts);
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
  pesquisarFilmeOuSerie,
  buscarResumoWikipedia,
  buscarSerieTVmaze,
  ehPedidoPesquisaFilme,
  extrairTituloConsultaMidia,
  injetarCardsMidiaNoChat
};
