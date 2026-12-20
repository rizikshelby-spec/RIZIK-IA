import assert from "node:assert/strict";
import { SabedoriaUniversal } from "../sabedoria_universal.js";
import { Prog } from "../programacao.js";
import { Conversa } from "../conversa.js";

const greeting = "Olá, BACH! Este é um teste automático da conversa. Responda com uma frase curta.";
assert.equal(SabedoriaUniversal.handle(greeting), null, "Uma saudação com pontuação não pode virar lista de assuntos.");
const greetingReply = Conversa.responder(greeting, {hora:11});
assert.match(greetingReply,/estou aqui e funcionando/i,
  "saudação com pedido curto de teste deve receber resposta conversacional, não cair no fallback genérico");
assert.doesNotMatch(greetingReply,/não encontrei evidência suficiente/i);

const greetingQuestion = "Olá, BACH, como você está?";
assert.equal(SabedoriaUniversal.handle(greetingQuestion), null, "Uma saudação seguida de pergunta simples não é lista.");

const threeTopics = SabedoriaUniversal.handle("carros, motos, aviões");
assert.ok(threeTopics?.texto.includes("vários assuntos"), "Uma lista explícita com três temas deve ser detectada.");

const conjunctionList = SabedoriaUniversal.handle("carros, motos e aviões");
assert.ok(conjunctionList?.texto.includes("vários assuntos"), "Uma lista explícita com conjunção deve ser detectada.");


const genericGreetingReply = Prog.desconhecido(greeting, {});
assert.ok(!/Você tem razão/.test(genericGreetingReply), "Uma saudação não pode acionar pedido de desculpas por falha.");
assert.match(genericGreetingReply, /Olá! Estou aqui/, "Uma saudação deve receber uma resposta natural.");

const explicitComplaint = Prog.desconhecido("BACH, você não entendeu o que eu perguntei", {});
assert.ok(/Você tem razão/.test(explicitComplaint), "Uma reclamação explícita sobre compreensão deve acionar a recuperação.");


const listaTemas = SabedoriaUniversal.detectarListaTemas("carros, motos e aviões");
assert.ok(listaTemas?.texto);
assert.match(listaTemas.texto, /vários assuntos juntos/i);

console.log("SabedoriaUniversal: saudações simples e listas explícitas aprovadas.");
