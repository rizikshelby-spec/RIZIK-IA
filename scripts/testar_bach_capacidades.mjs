import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BACHCapacidades } from "../bach_capacidades.js";
import { auditarSemIAExterna } from "../capacidades_avancadas.js";

// A ponte também segue a regra: só a BACH, nenhuma IA externa.
const fonte = readFileSync(new URL("../bach_capacidades.js", import.meta.url), "utf8");
assert.equal(auditarSemIAExterna(fonte).ok, true);
const site = readFileSync(new URL("../index.html", import.meta.url), "utf8");
assert.match(site, /BACH_NATURAL_CHAT_KEY = "bach_natural_chat_v1"/);
assert.match(site, /localStorage\.getItem\(BACH_NATURAL_CHAT_KEY\) !== "disabled"/);
assert.match(site, /if \(naturalConversationTurn && proprioTentado\)/);
assert.match(site, /Não vou substituir essa falha por uma frase pronta/);
assert.doesNotMatch(site, /if \(experimentalConversationTurn && proprioTentado\)/);


// Diagnóstico interno existe, mas não é uma forma de conversar.
const status = BACHCapacidades.status();
assert.equal(status.camadas.length, 4);
assert.ok(status.camadas.every((c) => c.funcoes > 5));
assert.equal(BACHCapacidades.responder("/capacidades"), null);
assert.equal(BACHCapacidades.responder("capacidades"), null);

// Data: linguagem natural, inclusive número por extenso.
const data = BACHCapacidades.responder("que dia é daqui a 10 dias?");
assert.ok(data?.texto.includes("faltam 10 dias"), data?.texto);
const dataPorExtenso = BACHCapacidades.responder("me diz que dia será daqui a dez dias?");
assert.ok(dataPorExtenso?.texto.includes("faltam 10 dias"), dataPorExtenso?.texto);
const dataEmDias = BACHCapacidades.responder("que data será em 3 dias?");
assert.ok(dataEmDias?.texto.includes("faltam 3 dias"), dataEmDias?.texto);

// Síntese de regra sem exigir verbo de comando.
const sintese = BACHCapacidades.responder("descobre a regra: 1→3, 2→5, 3→7, 4→9");
assert.match(sintese.texto, /f\(5\) = 11/);
const padraoNatural = BACHCapacidades.responder("qual padrão aparece nestes exemplos: 1→3, 2→5, 3→7, 4→9?");
assert.match(padraoNatural.texto, /f\(5\) = 11/);

// Planejamento em linguagem natural.
const plano = BACHCapacidades.responder("monta um plano para estudar matemática");
assert.match(plano.texto, /Plano para/);
assert.match(plano.texto, /Verificação/);
const planoNatural = BACHCapacidades.responder("me ajuda a planejar meus estudos de matemática");
assert.match(planoNatural.texto, /Plano para/);
assert.match(planoNatural.texto, /Verificação/);

// Memória em linguagem natural.
const guardado = BACHCapacidades.responder("lembra que meu projeto se chama BACH");
assert.match(guardado.texto, /Guardado/);
const memoriaNatural = BACHCapacidades.responder("guarde na memória que meu segundo projeto se chama Farol");
assert.match(memoriaNatural.texto, /Guardado/);
const lembrado = BACHCapacidades.responder("o que você lembra sobre meu projeto?");
assert.match(lembrado.texto, /BACH/);
const esquecido = BACHCapacidades.responder("esquece o que eu disse sobre projeto");
assert.match(esquecido.texto, /Esqueci|Não encontrei/);

// Análise estática por pedido natural, sem prefixo de comando.
const codigo = "analisa esse código:\n\x60\x60\x60js\nfunction soma(a, b) { return eval(a + b); }\n\x60\x60\x60";
const analise = BACHCapacidades.responder(codigo);
assert.match(analise.texto, /Análise estática/);
const codigoNatural = "dá uma olhada neste trecho e vê o que está errado:\n\x60\x60\x60js\nfunction soma(a, b) { return eval(a + b); }\n\x60\x60\x60";
const analiseNatural = BACHCapacidades.responder(codigoNatural);
assert.match(analiseNatural.texto, /Análise estática/);

// Conversa comum não é interceptada pelo roteador de ferramentas.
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

console.log("Capacidades naturais, diagnóstico interno e ausência de comando /capacidades: OK.");
