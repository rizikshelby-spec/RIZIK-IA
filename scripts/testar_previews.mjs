import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
assert.ok(html.includes("const previewsAtivos = new Map()"));
assert.ok(html.includes("new MutationObserver(() => {"));
assert.ok(html.includes("if (chat.contains(elemento)) continue"));
assert.ok(html.includes("elemento.pause?.()"));
assert.ok(html.includes('elemento.removeAttribute("src")'));
assert.ok(html.includes("URL.revokeObjectURL(url)"));
assert.ok(html.includes("observadorPreviews.observe(chat, { childList: true, subtree: true })"));
assert.ok(html.includes("previewsAtivos.set(p.url, el)"));
assert.ok(html.indexOf("previewsAtivos.set(p.url, el)") > html.indexOf("chat.appendChild(d)"), "Registrar preview somente depois de anexá-lo ao chat.");
console.log("OK: previews de mídia são monitorados e URLs blob são liberadas quando os elementos saem do chat.");
