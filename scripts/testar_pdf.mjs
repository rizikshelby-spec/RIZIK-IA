import assert from "node:assert/strict";
import { formatarTextoPDF } from "../arquivos.js";

const texto = formatarTextoPDF("manual.pdf", ["Primeira página", "Segunda página"], 2, 2);
assert.equal(texto, "Documento PDF: manual.pdf\n\nPágina 1\nPrimeira página\n\nPágina 2\nSegunda página");
assert.equal(texto.includes("\\n"), false, "O texto extraído não deve conter barra-n literal");
assert.equal(formatarTextoPDF("scan.pdf", [], 1, 1), "", "PDF sem texto selecionável deve resultar em texto vazio");
const limitado = formatarTextoPDF("longo.pdf", ["A".repeat(100), "B".repeat(100)], 5, 2, 80);
assert.ok(limitado.startsWith("Documento PDF: longo.pdf"));
assert.ok(limitado.includes("[Leitura limitada às primeiras 2 páginas de 5.]"));
assert.ok(limitado.length < 140, "O conteúdo extraído deve respeitar o limite configurado mais o aviso");
console.log("OK: extração de PDF usa quebras de linha reais, trata PDF vazio e informa limite de páginas.");
