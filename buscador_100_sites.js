/* BACH AI 7.9 — Coletor Multi-Motores de até 100 Sites Reais de Vídeos */

const DOMINIOS_BUSCA = /(?:bing\.com|yahoo\.com|google\.com|duckduckgo\.com|yandex\.|baidu\.com|msn\.com|jina\.ai|codetabs\.com)/i;

function unwrapUrl(link) {
  let out = String(link || "").trim();
  if (out.startsWith("//")) out = "https:" + out;
  try {
    const u = new URL(out);
    if (u.hostname.includes("duckduckgo.com")) {
      return u.searchParams.get("uddg") || out;
    }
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

function classificarVideoReal(url) {
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol) || DOMINIOS_BUSCA.test(u.hostname)) return null;
    const h = u.hostname.replace(/^www\./, "").toLowerCase();
    const p = u.pathname;

    if ((h === "youtube.com" || h === "m.youtube.com") && ((p === "/watch" && u.searchParams.get("v")) || /^\/shorts\/[A-Za-z0-9_-]{11}/.test(p))) {
      return { fonte: "YouTube", icon: "📺", kind: "youtube" };
    }
    if (h === "youtu.be" && /^\/[A-Za-z0-9_-]{11}/.test(p)) {
      return { fonte: "YouTube", icon: "📺", kind: "youtube" };
    }
    if (h === "dailymotion.com" && /^\/video\/[A-Za-z0-9]+/i.test(p)) {
      return { fonte: "Dailymotion", icon: "🎞️", kind: "dailymotion" };
    }
    if (h === "vimeo.com" && /^\/(?:video\/)?\d{5,12}/.test(p)) {
      return { fonte: "Vimeo", icon: "🎬", kind: "vimeo" };
    }
    if (h.includes("twitch.tv") && /^\/videos\/\d+/.test(p)) {
      return { fonte: "Twitch", icon: "🎮", kind: "webvideo" };
    }
    if (h.includes("tiktok.com") && /\/video\/\d+/.test(p)) {
      return { fonte: "TikTok", icon: "🎵", kind: "webvideo" };
    }
    if (h.includes("rumble.com") && /^\/v[a-z0-9]+/i.test(p)) {
      return { fonte: "Rumble", icon: "🎬", kind: "webvideo" };
    }
    if (h.includes("ted.com") && /^\/talks\//.test(p)) {
      return { fonte: "TED", icon: "🎤", kind: "webvideo" };
    }
    if (/\.(mp4|webm)$/i.test(p)) {
      return { fonte: "MP4", icon: "🎥", kind: "mp4" };
    }
  } catch {}
  return null;
}

async function req(url, ms = 6500, json = true) {
  const c = new AbortController();
  const id = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal });
    if (!r.ok) return null;
    return json ? await r.json() : await r.text();
  } catch {
    return null;
  } finally {
    clearTimeout(id);
  }
}

async function reqProxy(url) {
  const t1 = await req("https://r.jina.ai/" + url, 8500, false);
  if (t1 && t1.length > 180 && !/HTTP 429|Too Many Requests|Confirme que é humano|verify you are human/i.test(t1.slice(0, 400))) {
    return t1;
  }
  return (await req("https://api.codetabs.com/v1/proxy?quest=" + encodeURIComponent(url), 7500, false)) || "";
}

function extrairVideosTexto(txt) {
  const out = [];
  for (const m of String(txt || "").matchAll(/\[([^\]\n]{4,160})\]\(((?:https?:)?\/\/[^)\s]+)\)/g)) {
    const url = unwrapUrl(m[2]);
    const info = classificarVideoReal(url);
    if (!info) continue;
    const tit = m[1].replace(/[#*_`\[\]]/g, "").trim();
    if (tit && !/^(?:assistir|ver|watch|youtube|dailymotion|vimeo)$/i.test(tit)) {
      out.push({ url, tituloRaw: tit, ...info });
    }
  }
  return out;
}

export async function coletar100SitesVideo(busca, opts = {}) {
  const limite = Math.min(120, Math.max(20, Number(opts.limite) || 100));
  const onProg = typeof opts.onProgresso === "function" ? opts.onProgresso : () => {};
  onProg("🌐 Varrendo vários sites (meta: até " + limite + " vídeos reais) para “" + busca + "”...");

  const q = encodeURIComponent(busca);
  const res = await Promise.allSettled([
    req("https://api.dailymotion.com/videos?search=" + q + "&fields=id,title,description,allow_embed,thumbnail_360_url&limit=25&page=1&languages=pt&country=br", 6500),
    req("https://api.dailymotion.com/videos?search=" + q + "&fields=id,title,description,allow_embed,thumbnail_360_url&limit=25&page=2", 6500),
    req("https://sepiasearch.org/api/v1/search/videos?search=" + q + "&count=20&nsfw=false", 6000),
    req("https://archive.org/advancedsearch.php?q=" + q + "+AND+mediatype:movies&fl[]=identifier,title,description&rows=20&output=json", 6500),
    req("https://inv.nadeko.net/api/v1/search?q=" + q + "&type=video&page=1", 5500),
    req("https://invidious.nerdvpn.de/api/v1/search?q=" + q + "&type=video&page=1", 5500),
    req("https://pipedapi.kavin.rocks/search?q=" + q + "&filter=videos", 5500),
    reqProxy("https://www.youtube.com/results?search_query=" + q),
    reqProxy("https://br.search.yahoo.com/search?p=" + encodeURIComponent(busca + " video youtube")),
    reqProxy("https://html.duckduckgo.com/html/?kl=br-pt&q=" + encodeURIComponent(busca + " video"))
  ]);

  const brutos = [];
  const add = x => { if (x?.url) brutos.push(x); };

  [0, 1].forEach(i => {
    (res[i].value?.list || []).forEach(v => {
      if (v?.id && v.allow_embed !== false) {
        add({
          url: "https://www.dailymotion.com/video/" + v.id,
          tituloRaw: v.title,
          desc: v.description || "",
          thumb: v.thumbnail_360_url || "",
          fonte: "Dailymotion",
          icon: "🎞️",
          kind: "dailymotion",
          apiVerificado: true
        });
      }
    });
  });

  (res[2].value?.data || []).forEach(v => add({
    url: v.url,
    tituloRaw: v.name,
    desc: v.description || "",
    fonte: "PeerTube",
    icon: "🎥",
    kind: "peertube",
    apiVerificado: Boolean(v.name)
  }));

  (res[3].value?.response?.docs || []).forEach(d => add({
    url: "https://archive.org/details/" + encodeURIComponent(d.identifier),
    tituloRaw: d.title,
    desc: Array.isArray(d.description) ? d.description.join(" ") : (d.description || ""),
    fonte: "Archive.org",
    icon: "🎥",
    kind: "archive",
    apiVerificado: Boolean(d.title)
  }));

  [4, 5].forEach(i => {
    (Array.isArray(res[i].value) ? res[i].value : []).forEach(v => {
      if (v?.videoId) {
        add({
          url: "https://www.youtube.com/watch?v=" + v.videoId,
          tituloRaw: v.title,
          desc: v.description || "",
          fonte: "YouTube",
          icon: "📺",
          kind: "youtube"
        });
      }
    });
  });

  (res[6].value?.items || []).forEach(v => {
    if (v?.url && /watch\?v=/.test(v.url)) {
      add({
        url: v.url.startsWith("http") ? v.url : "https://www.youtube.com" + v.url,
        tituloRaw: v.title,
        desc: v.shortDescription || "",
        fonte: "YouTube",
        icon: "📺",
        kind: "youtube"
      });
    }
  });

  [7, 8, 9].forEach(i => extrairVideosTexto(res[i].value).forEach(add));

  const vistos = new Set();
  return brutos.filter(item => {
    const k = item.url.replace(/^https?:\/\/(?:www\.|m\.)/, "").replace(/\/$/, "");
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  }).slice(0, limite);
}
