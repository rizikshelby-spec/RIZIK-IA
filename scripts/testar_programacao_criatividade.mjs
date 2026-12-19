import assert from "node:assert/strict";
import {Prog} from "../programacao.js";
import {Creativity} from "../creativity.js";

const loop=Prog.responder("Como fazer um loop em JavaScript?");
assert.ok(loop,"a pergunta em português deve ser reconhecida como programação");
assert.match(loop,/JavaScript:/);
assert.match(loop,/for \(let i = 0; i < 5; i\+\+\)/);
assert.match(loop,/Python:/);

const functionExample=Prog.responder("Explique uma função em Python.");
assert.ok(functionExample);
assert.match(functionExample,/def soma\(a, b\)/);
assert.match(functionExample,/return a \+ b/);

const debug=Prog.responder("Como corrigir um bug no código?");
assert.ok(debug);
assert.match(debug,/Leia o erro exato/);
assert.match(debug,/menor trecho/);

const ideas=Creativity.handle("/ideia aplicativo de estudos");
assert.match(ideas,/IDEIAS PARA: aplicativo de estudos/);
assert.match(ideas,/começo|começo/i);
assert.match(ideas,/Criar uma versão simples/);

const story=Creativity.handle("/historia astronomia");
assert.match(story,/HISTÓRIA — astronomia/);
assert.match(story,/protagonista decidiu investigar/);
assert.match(story,/estratégia/);

const character=Creativity.handle("/personagem BACH AI");
assert.match(character,/PERSONAGEM — BACH AI/);
assert.match(character,/Talento:/);
assert.match(character,/Ponto fraco:/);
assert.match(character,/Conflito:/);

assert.equal(Creativity.handle("conte uma história de astronomia"),null,
  "o módulo criativo offline só deve assumir comandos criativos explícitos");

console.log("Capacidades em português: programação, depuração, ideias, narrativa e personagens aprovadas.");
