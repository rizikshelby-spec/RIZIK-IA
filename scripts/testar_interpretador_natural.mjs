import assert from "node:assert/strict";
import { InterpretadorNatural } from "../interpretador_natural.js";

const casos = [
  ["Mostre o status da memória", "/memoria status"],
  ["Quero apagar minha memória", "/memoria limpar"],
  ["Confirmo", "/memoria confirmar"],
  ["Cancele a limpeza da memória", "/memoria cancelar"],
  ["Preciso de ajuda", "/ajuda"],
  ["Começar uma nova conversa", "/clear"],
  ["Copie a conversa inteira", "/copiar"],
  ["Mostre o histórico", "/historico"],
  ["Sobre a BACH", "sobre a bach"],
  ["Mude o modo de raciocínio para profundo", "/ia profundo"],
  ["Pense com mais profundidade", "/ia profundo"],
  ["Responda mais rápido", "/ia rapido"],
  ["Audite esta conversa", "/auditar"]
];
for (const [entrada, esperado] of casos) {
  assert.equal(InterpretadorNatural.normalizarEntrada(entrada), esperado, entrada);
}

// Não deve transformar pedidos ambíguos, código, texto longo ou comandos já existentes.
for (const entrada of [
  "Quero pesquisar como funciona a memória do computador",
  "Apague o histórico do navegador, não a memória da BACH",
  "const x = () => 42;",
  "```js\nalert(1)\n```",
  "/nuvem status",
  "/memoria status"
]) {
  assert.equal(InterpretadorNatural.normalizarEntrada(entrada), entrada.trim(), entrada.slice(0, 60));
}
assert.equal(InterpretadorNatural.normalizarEntrada(""), "");
assert.equal(InterpretadorNatural.normalizarEntrada("a".repeat(181)), "a".repeat(181));
console.log("OK: linguagem natural converte ações inequívocas e preserva pedidos ambíguos, código e comandos existentes.");
