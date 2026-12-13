import assert from "node:assert/strict";
import fs from "node:fs";
import { criarRegistroPreviews } from "../previews.js";

function elementoFake(tagName = "VIDEO") {
  return {
    tagName,
    pausas: 0,
    cargas: 0,
    srcRemovido: false,
    pause() { this.pausas++; },
    removeAttribute(nome) { if (nome === "src") this.srcRemovido = true; },
    load() { this.cargas++; }
  };
}

const revogados = [];
const registry = criarRegistroPreviews({ revokeObjectURL: url => revogados.push(url) });
const url = "blob:https://bach.local/video-1";
const playerPreview = elementoFake();

assert.equal(registry.registrar("https://cdn.example/video.mp4", playerPreview), false);
assert.equal(registry.registrar(url, playerPreview), true);
assert.equal(registry.reter(url), true, "O player modal deve reter uma referência da URL.");
assert.equal(registry.varrer(() => false), 1, "A remoção do cartão deve ser detectada.");
assert.deepEqual(registry.obterEstado(url), { referencias: 1, removido: true, revogado: false });
assert.deepEqual(revogados, [], "A URL não pode ser revogada enquanto o modal usa o vídeo.");
assert.equal(playerPreview.pausas, 1, "O elemento removido precisa parar imediatamente mesmo com URL retida pelo modal.");
assert.equal(playerPreview.cargas, 1);
assert.equal(playerPreview.srcRemovido, true, "O elemento antigo precisa soltar sua referência ao recurso.");
assert.equal(registry.liberar(url), true, "Fechar o modal deve liberar a referência.");
assert.equal(registry.obterEstado(url), null);
assert.deepEqual(revogados, [url], "A URL deve ser revogada exatamente uma vez após o último uso.");
assert.equal(playerPreview.pausas, 1, "O elemento já limpo não deve ser pausado novamente.");
assert.equal(registry.liberar(url), false, "Liberar uma URL já finalizada não pode provocar segunda revogação.");

const urlSemModal = "blob:https://bach.local/image-2";
const imagem = elementoFake("IMG");
assert.equal(registry.registrar(urlSemModal, imagem), true);
assert.equal(registry.varrer(() => false), 1);
assert.equal(revogados.filter(x => x === urlSemModal).length, 1, "Preview removido sem consumidores deve ser revogado imediatamente.");

const urlComDuasReferencias = "blob:https://bach.local/video-3";
const player = elementoFake();
registry.registrar(urlComDuasReferencias, player);
assert.equal(registry.reter(urlComDuasReferencias), true);
assert.equal(registry.reter(urlComDuasReferencias), true);
registry.marcarRemovido(urlComDuasReferencias);
assert.equal(player.pausas, 1, "O preview removido deve parar mesmo se existirem duas referências do modal.");
registry.liberar(urlComDuasReferencias);
assert.equal(revogados.includes(urlComDuasReferencias), false, "Uma referência restante deve manter a URL viva.");
registry.liberar(urlComDuasReferencias);
assert.equal(revogados.filter(x => x === urlComDuasReferencias).length, 1);

const urlForcada = "blob:https://bach.local/video-4";
registry.registrar(urlForcada, elementoFake());
registry.reter(urlForcada);
registry.limparTudo();
assert.equal(revogados.filter(x => x === urlForcada).length, 1, "Limpeza final deve liberar referências sem duplicar revogação.");
assert.equal(registry.size, 0);

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
assert.ok(html.includes('loadMod("previews.js", "./previews.js?v=84")'));
assert.ok(html.includes("PreviewRegistry.criar("));
assert.ok(html.includes("previewsAtivos.reter(url)"));
assert.ok(html.includes("previewsAtivos.liberar(url)"));
assert.ok(html.includes("previewsAtivos.varrer(elemento => chat.contains(elemento))"));
assert.ok(html.includes('videoModal.querySelectorAll("video,audio")'));
assert.ok(html.includes("previewsAtivos.registrar(p.url, el)"));
assert.ok(
  html.indexOf("previewsAtivos.registrar(p.url, el)") > html.indexOf("chat.appendChild(d)"),
  "Registrar a URL depois de anexar o preview ao chat."
);
console.log("OK: ciclo de vida de blob URLs, retenção do player modal, referências múltiplas e limpeza final.");
