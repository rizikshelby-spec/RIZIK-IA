/* BACH AI 7.9 — Motor Orquestrador de Vídeos Fiéis (100 Sites + 8 Clones) */

import { coletar100SitesVideo } from "./buscador_100_sites.js?v=84";
import { executarClonesBach } from "./clones_bach.js?v=84";

function intercalarPorFonte(lista, max = 10) {
  const grupos = new Map();
  for (const v of lista) {
    const f = v.fonte || "Web";
    if (!grupos.has(f)) grupos.set(f, []);
    grupos.get(f).push(v);
  }
  const cols = [...grupos.values()], out = [];
  let r = 0, tem = true;
  while (out.length < max && tem) {
    tem = false;
    for (const g of cols) {
      if (r < g.length) {
        tem = true;
        out.push(g[r]);
        if (out.length >= max) break;
      }
    }
    r++;
  }
  return out;
}

export async function buscarVideos100Fieis(busca, opts = {}) {
  const passo = typeof opts.passo === "function" ? opts.passo : () => {};
  const deveCancelar = typeof opts.deveCancelar === "function" ? opts.deveCancelar : () => false;

  const candidatos = await coletar100SitesVideo(busca, {
    limite: opts.limite || 100,
    onProgresso: passo
  });

  if (!candidatos.length) {
    return { ok: false, videos: [], totalLidos: 0, texto: "" };
  }

  const res = await executarClonesBach(candidatos, busca, {
    clones: opts.clones || 8,
    onProgresso: passo,
    deveCancelar
  });

  let escolhidos = res.fieis;
  let aviso = "";
  if (!escolhidos.length && res.abertosParciais.length) {
    const bons = res.abertosParciais.filter(v => (v.fidelidade?.score || 0) >= 45);
    if (bons.length) {
      escolhidos = bons;
      aviso = "\n\nℹ️ *Mostrando os resultados mais próximos que realmente abriram.*";
    }
  }

  const finais = intercalarPorFonte(escolhidos, 10);
  if (!finais.length) {
    return {
      ok: false,
      videos: [],
      totalLidos: res.totalLidos,
      quebrados: res.quebrados.length,
      texto:
        "🎬 Os **" + res.clonesUsados + " Clones da Bach** leram **" + res.totalLidos + " links** " +
        "(descartando **" + res.quebrados.length + " quebrado(s)/bloqueado(s)**), mas nenhum tinha exatamente o que você pediu sobre **“" + busca + "”**.\n\n" +
        "Tente enviar palavras-chave mais diretas (ex.: `vídeos de " + busca.split(/\s+/).slice(0, 3).join(" ") + "`)."
    };
  }

  const fontes = [...new Set(finais.map(v => v.fonte).filter(Boolean))];
  const links = finais.map((v, i) => {
    const tit = String(v.titulo || "Vídeo").replace(/[\[\]]/g, "").trim();
    const url = String(v.url || "").replace(/[()]/g, "");
    return (i + 1) + ". [" + tit + "](" + url + ") — *" + v.fonte + " • " + v.fidelidade.score + "% fiel*";
  }).join("\n");

  return {
    ok: true,
    videos: finais,
    totalLidos: res.totalLidos,
    texto:
      "🎬 **Vídeos verificados para “" + busca + "”** (" + finais.length + " fiéis escolhidos entre **" +
      res.totalLidos + " sites** lidos por **" + res.clonesUsados + " Clones da Bach**):\n\n" +
      links + aviso +
      "\n\nℹ️ Os links foram avaliados quanto à abertura e à relevância. A reprodução depende do formato do vídeo, do site de origem e das permissões do navegador; alguns serviços não permitem reprodução incorporada. *(Descartados " + res.quebrados.length + " links que não abriram durante a verificação.)*",
    origem: "🎬 100 sites + 8 clones (" + fontes.slice(0, 3).join(" • ") + ")",
    ultimoTema: "videos " + busca
  };
}
