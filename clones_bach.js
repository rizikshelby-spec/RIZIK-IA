/* BACH AI 7.9 — Clones Paralelos da Bach para Ler até 100 Sites */

import { lerEVerificarVideo } from "./leitor_video_web.js?v=78";

export async function executarClonesBach(candidatos, pedido, opts = {}) {
  const lista = Array.isArray(candidatos) ? candidatos : [];
  const total = lista.length;
  const numClones = Math.min(Number(opts.clones) || 8, Math.max(1, total));
  const onProgresso = typeof opts.onProgresso === "function" ? opts.onProgresso : () => {};
  const deveCancelar = typeof opts.deveCancelar === "function" ? opts.deveCancelar : () => false;

  let indice = 0;
  let lidos = 0;
  const fieis = [];
  const abertosParciais = [];
  const quebrados = [];
  const urlsVistas = new Set();

  async function workerClone(cloneId) {
    while (indice < total && !deveCancelar()) {
      const idxAtual = indice++;
      const item = lista[idxAtual];
      if (!item?.url || urlsVistas.has(item.url)) {
        lidos++;
        continue;
      }
      urlsVistas.add(item.url);

      try {
        const res = await lerEVerificarVideo(item, pedido);
        if (res.abre) {
          if (res.fidelidade?.fiel) fieis.push(res);
          else abertosParciais.push(res);
        } else {
          quebrados.push(item.url);
        }
      } catch {
        quebrados.push(item.url);
      }

      lidos++;
      if (lidos % 5 === 0 || lidos === total) {
        onProgresso(
          "👯 " + numClones + " Clones da Bach lendo: " + lidos + "/" + total +
          " sites • ✅ " + fieis.length + " fiéis encontrados"
        );
      }
    }
    return cloneId;
  }

  onProgresso("👯 Ativando " + numClones + " Clones da Bach para ler " + total + " sites...");
  const promessas = Array.from({ length: numClones }, (_, i) => workerClone(i + 1));
  await Promise.allSettled(promessas);

  fieis.sort((a, b) => (b.fidelidade?.score || 0) - (a.fidelidade?.score || 0));
  abertosParciais.sort((a, b) => (b.fidelidade?.score || 0) - (a.fidelidade?.score || 0));

  return {
    fieis,
    abertosParciais,
    quebrados,
    totalLidos: lidos,
    clonesUsados: numClones
  };
}
