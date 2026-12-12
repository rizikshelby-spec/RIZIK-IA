/* BACH AI 7.9 — Coletor Multi-Motores de até 100 Sites de Vídeos */

function unwrapUrl(link) {
  let out = String(link || "").trim();
  if (out.startsWith("//")) out = "https:" + out;
  try {
    const u = new URL(out);
    if (u.hostname.includes("duckduckgo.com")) return u.searchParams.get("uddg") || out;
    if (u.hostname.includes("search.yahoo.com")) {
      const m = out.match(/\/RU=([^/]+)/i);
      return m ? decodeURIComponent(m[1]) : (u.searchParams.get("rurl") || out);
    }
    if (u.hostname.includes("bing.com") && u.pathname.startsWith("/ck/")) {
      const rawU = u.searchParams.get("u") || "";
      if (rawU.startsWith("a1")) {
        let b64 = rawU.slice(2).replace(/-/g, "+").replace(/_/g, "/");
        while (b64.length % 4) b64 += "=";
        const dec = new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
        if (/^https?:\/\//i.test(dec)) return dec;
      }
    }
  } catch {}
  return out;
}

async function req(url, ms = 6500, json = true) {
  const c = new AbortController(), id = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal });
    if (!r.ok) return null;
    return json ? await r.json() : await r.text();
  } catch { return null; } finally { clearTimeout(id); }
}

async function reqProxy(url) {
  const t1 = await req("https://r.jina.ai/" + url, 8500, false);
  if (t1 && t1.length > 150 && !/HTTP 429|Too Many Requests/i.test(t1.slice(0, 250))) return t1;
  return (await req("https://api.codetabs.com/v1/proxy?quest=" + encodeURIComponent(url), 7500, false)) || "";
}

function extrairVideosTexto(txt) {
  const out = [];
  const reMd = /\[([^\]\n]{3,160})\]\(((?:https?:)?\/\/[^)\s]+)\)/g;
  for (const m of String(txt || "").matchAll(reMd)) {
    const url = unwrapUrl(m[2]);
    if (!/^https?:\/\//i.test(url) || /aclick|doubleclick|googleadservices/i.test(url)) continue;
    const ehVid = /(youtube\.com\/(?:watch|shorts)|youtu\.be\/|dailymotion\.com\/video|vimeo\.com\/\d+|twitch\.tv|tiktok\.com|rumble\.com|odysee\.com|bilibili\.com|ted\.com\/talks|\.(?:mp4|webm))/i.test(url);
    if (!ehVid) continue;
    const fonte = /youtube|youtu\.be/i.test(url) ? "YouTube" : /dailymotion/i.test(url) ? "Dailymotion" : /vimeo/i.test(url) ? "Vimeo" : "Web";
    const icon = fonte === "YouTube" ? "📺" : fonte === "Dailymotion" ? "🎞️" : "🎬";
    out.push({ url, tituloRaw: m[1].replace(/[#*_`\[\]]/g, "").trim(), fonte, icon, kind: fonte.toLowerCase() });
  }
  return out;
}

export async function coletar100SitesVideo(busca, opts = {}) {
  const limite = Math.min(120, Math.max(20, Number(opts.limite) || 100));
  const onProg = typeof opts.onProgresso === "function" ? opts.onProgresso : () => {};
  onProg("🌐 Varrendo vários sites (meta: até " + limite + " links) para “" + busca + "”...");

  const q = encodeURIComponent(busca);
  const res = await Promise.allSettled([
    req("https://api.dailymotion.com/videos?search=" + q + "&fields=id,title,description&limit=25&page=1", 6000),
    req("https://api.dailymotion.com/videos?search=" + q + "&fields=id,title,description&limit=25&page=2", 6000),
    req("https://sepiasearch.org/api/v1/search/videos?search=" + q + "&count=25", 6000),
    req("https://archive.org/advancedsearch.php?q=" + q + "+AND+mediatype:movies&fl[]=identifier,title,description&rows=20&output=json", 6500),
    req("https://inv.nadeko.net/api/v1/search?q=" + q + "&type=video&page=1", 5000),
    req("https://pipedapi.kavin.rocks/search?q=" + q + "&filter=videos", 5000),
    reqProxy("https://www.youtube.com/results?search_query=" + q),
    reqProxy("https://br.search.yahoo.com/search?p=" + encodeURIComponent(busca + " video")),
    reqProxy("https://www.bing.com/search?q=" + encodeURIComponent(busca + " site:youtube.com OR site:dailymotion.com OR site:vimeo.com OR site:twitch.tv")),
    reqProxy("https://html.duckduckgo.com/html/?kl=br-pt&q=" + encodeURIComponent(busca + " video"))
  ]);

  const brutos = [], add = x => { if (x?.url) brutos.push(x); };
  [0, 1].forEach(i => (res[i].value?.list || []).forEach(v => add({
    url: "https://www.dailymotion.com/video/" + v.id, tituloRaw: v.title, desc: v.description || "",
    fonte: "Dailymotion", icon: "🎞️", kind: "dailymotion", apiVerificado: true
  })));
  (res[2].value?.data || []).forEach(v => add({
    url: v.url, tituloRaw: v.name, desc: v.description || "", fonte: "PeerTube", icon: "🎥", kind: "peertube", apiVerificado: Boolean(v.name)
  }));
  (res[3].value?.response?.docs || []).forEach(d => add({
    url: "https://archive.org/details/" + encodeURIComponent(d.identifier), tituloRaw: d.title,
    desc: Array.isArray(d.description) ? d.description.join(" ") : (d.description || ""),
    fonte: "Archive.org", icon: "🎥", kind: "archive", apiVerificado: Boolean(d.title)
  }));
  (Array.isArray(res[4].value) ? res[4].value : []).forEach(v => v.videoId && add({
    url: "https://www.youtube.com/watch?v=" + v.videoId, tituloRaw: v.title, desc: v.description || "", fonte: "YouTube", icon: "📺", kind: "youtube"
  }));
  (res[5].value?.items || []).forEach(v => v.url && add({
    url: v.url.startsWith("http") ? v.url : "https://www.youtube.com" + v.url, tituloRaw: v.title, desc: v.shortDescription || "", fonte: "YouTube", icon: "📺", kind: "youtube"
  }));
  [6, 7, 8, 9].forEach(i => extrairVideosTexto(res[i].value).forEach(add));

  const vistos = new Set();
  return brutos.filter(item => {
    const chave = item.url.replace(/^https?:\/\/(?:www\.|m\.)/, "").replace(/\/$/, "");
    if (vistos.has(chave)) return false;
    vistos.add(chave);
    return true;
  }).slice(0, limite);
}
