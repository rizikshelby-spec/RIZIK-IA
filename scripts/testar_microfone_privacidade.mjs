import assert from "node:assert/strict";
import fs from "node:fs";

const index = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const inicio = index.indexOf('let consentiuReconhecimentoRemoto = false;');
const fim = index.indexOf("botao.onclick = enviar;", inicio);
assert.ok(inicio >= 0 && fim > inicio, "O controlador de microfone e o envio precisam estar em bloco localizável.");
const bloco = index.slice(inicio, fim);
const aviso = bloco.indexOf("Aviso de privacidade:");
const consentimento = bloco.indexOf("consentiuReconhecimentoRemoto = true");
const startRecognition = bloco.indexOf("reconhecimentoVoz.toggle()");
assert.ok(aviso >= 0, "O usuário precisa ver o aviso sobre processamento remoto possível.");
assert.ok(consentimento > aviso, "O consentimento só pode ocorrer depois de o aviso ser apresentado.");
assert.ok(startRecognition > consentimento, "O reconhecimento não pode iniciar antes do consentimento.");
assert.match(bloco, /pode enviar o áudio a um serviço remoto/i);
assert.match(bloco, /Não fale senhas, tokens ou dados sensíveis/i);
assert.match(bloco, /toque novamente no botão/i);
assert.doesNotMatch(bloco, /localStorage\.setItem|sessionStorage\.setItem/,
  "O consentimento de voz permanece apenas em memória nesta sessão.");
assert.ok(index.includes('loadMod("reconhecimento_voz.mjs", "./reconhecimento_voz.mjs?v=84")'));
console.log("OK: aviso de processamento remoto, segundo toque explícito e consentimento não persistente do microfone.");
