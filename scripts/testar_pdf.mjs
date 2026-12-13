import assert from "node:assert/strict";
import { formatarTextoPDF } from "../arquivos.js";

const texto = formatarTextoPDF("manual.pdf", ["Primeira página", "Segunda página"], 2, 2);
assert.equal(texto, "Documento PDF: manual.pdf\n\nPágina 1\nPrimeira página\n\nPágina 2\nSegunda página");
assert.equal(texto.includes("\\n"), false, "O texto extraído não deve conter barra-n literal");
assert.equal(formatarTextoPDF("scan.pdf", [], 1, 1), "", "PDF sem texto selecionável deve resultar em texto vazio");
const limitado = formatarTextoPDF("longo.pdf", ["A".repeat(100), "B".repeat(100)], 5, 2, 80);
assert.ok(limitado.includes("[Leitura limitada às primeiras 2 páginas de 5.]"));
assert.ok(limitado.length <= 80, "Texto e aviso devem respeitar juntos o limite máximo configurado");
assert.ok(formatarTextoPDF("curto.pdf", ["A".repeat(100)], 1, 1, 12).length <= 12);
assert.equal(formatarTextoPDF("curto.pdf", ["conteúdo"], 1, 1, 0), "");
assert.ok(formatarTextoPDF("longo.pdf", ["texto"], 5, 2, 80).endsWith("[Leitura limitada às primeiras 2 páginas de 5.]"));
console.log("OK: extração de PDF usa quebras de linha reais, trata PDF vazio e informa limite de páginas.");
