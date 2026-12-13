import assert from "node:assert/strict";
import { Mente } from "../mente.js";

const menu = Mente.responder("vamos jogar", { history: [] });
assert.match(menu?.texto || "", /Escolha um jogo/);
const forca = Mente.responder("forca", { history: [] });
assert.match(forca?.texto || "", /FORCA!/);
const letra = Mente.responder("a", { history: [] });
assert.match(letra?.texto || "", /Palavra:|Acertou!|Perdeu!/);
const sair = Mente.responder("sair", { history: [] });
assert.match(sair?.texto || "", /Jogo encerrado/);

const quizMenu = Mente.responder("vamos jogar", { history: [] });
assert.match(quizMenu?.texto || "", /Escolha um jogo/);
const quiz = Mente.responder("quiz", { history: [] });
assert.match(quiz?.texto || "", /QUIZ!/);
const resposta = Mente.responder("b", { history: [] });
assert.match(resposta?.texto || "", /Certo|Errado/);
const sairQuiz = Mente.responder("sair", { history: [] });
assert.match(sairQuiz?.texto || "", /Jogo encerrado/);

const velhaMenu = Mente.responder("vamos jogar", { history: [] });
assert.match(velhaMenu?.texto || "", /Escolha um jogo/);
const velha = Mente.responder("jogo da velha", { history: [] });
assert.match(velha?.texto || "", /JOGO DA VELHA/);
const jogada = Mente.responder("1", { history: [] });
assert.match(jogada?.texto || "", /❌|⭕|Empate|ganhou/);
const sairVelha = Mente.responder("sair", { history: [] });
assert.match(sairVelha?.texto || "", /Jogo encerrado/);

console.log("OK: menu, seleção, rodada e encerramento dos jogos de chat.");
