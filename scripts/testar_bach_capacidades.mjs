import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BACHCapacidades } from "../bach_capacidades.js";
import { auditarSemIAExterna } from "../capacidades_avancadas.js";

// A ponte também segue a regra: só a BACH, nenhuma outra IA.
const fonte = readFileSync(new URL("../bach_capacidades.js", import.meta.url), "utf8");
assert.equal(auditarSemIAExterna(fonte).ok, true);

// Status lista as quatro camadas.
const status = BACHCapacidades.status();
assert.equal(status.camadas.length, 4);
assert.ok(status.camadas.every((c) => c.funcoes > 5));
const respostaStatus = BACHCapacidades.responder("/capacidades");
assert.match(respostaStatus.texto, /nenhuma outra IA/);

// Data relativa explícita.
const data = BACHCapacidades.responder("que dia é daqui a 10 dias?");
assert.ok(data?.texto.includes("faltam 10 dias"), data?.texto);
assert.equal(data.origem.includes("capacidades"), true);

// Síntese de regra a partir de exemplos.
const sintese = BACHCapacidades.responder("descobre a regra: 1→3, 2→5, 3→7, 4→9");
assert.match(sintese.texto, /f\(5\) = 11/);

// Plano passo a passo.
const plano = BACHCapacidades.responder("monta um plano para estudar matemática");
assert.match(plano.texto, /Plano para/);
assert.match(plano.texto, /Verificação/);

// Memória pedida explicitamente: guardar, lembrar e esquecer.
const guardado = BACHCapacidades.responder("lembra que meu projeto se chama BACH");
assert.match(guardado.texto, /Guardado/);
const lembrado = BACHCapacidades.responder("o que você lembra sobre meu projeto?");
assert.match(lembrado.texto, /BACH/);
const esquecido = BACHCapacidades.responder("esquece o que eu disse sobre projeto");
assert.match(esquecido.texto, /Esqueci|Não encontrei/);

// Análise de código com bloco.
const codigo = "analisa esse código:\n```js\nfunction soma(a, b) { return eval(a + b); }\n```";
const analise = BACHCapacidades.responder(codigo);
assert.match(analise.texto, /Análise estática/);

// Conversa comum NÃO é interceptada: segue o fluxo normal da BACH.
for (const mensagem of [
  "oi, tudo bem?",
  "me conta uma piada",
  "o que é fotossíntese?",
  "amanhã eu vou viajar",
  "quem foi Santos Dumont?",
  "",
]) {
  assert.equal(BACHCapacidades.responder(mensagem), null, mensagem);
}

console.log(
  "Ponte das capacidades: status, data, síntese, plano, memória e código " +
  "respondem; conversa comum segue o fluxo normal — só a BACH."
);
