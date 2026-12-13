import assert from "node:assert/strict";

const mapa = new Map([["bach_cloud_url_v1", "https://bach-cloud.example/worker"]]);
globalThis.localStorage = {
  getItem: key => mapa.get(key) ?? null,
  setItem: (key, value) => mapa.set(key, String(value)),
  removeItem: key => mapa.delete(key),
  clear: () => mapa.clear(),
  key: index => [...mapa.keys()][index] ?? null,
  get length() { return mapa.size; }
};
globalThis.sessionStorage = globalThis.localStorage;

const enviados = [];
globalThis.fetch = async (url, options) => {
  enviados.push({ url, payload: JSON.parse(options.body) });
  return { ok: true, status: 200 };
};

const { NLUNeural } = await import("../nlu_neural.js?test=cloud-privacy");
const entradasSensíveis = [
  "meu email é pessoa@example.com",
  "CPF 123.456.789-09",
  "meu telefone 11999999999",
  "cartão 4111 1111 1111 1111",
  "senha: muitoSegura123",
  "senha é muitoSegura123",
  "token ghp_123456789012345678901234"
];

for (const entrada of entradasSensíveis) {
  assert.equal(
    NLUNeural.enviarParaNuvem({ tipo: "falha", entrada }),
    false,
    "Entrada sensível não pode sair do navegador: " + entrada
  );
}
assert.equal(
  NLUNeural.enviarParaNuvem({
    tipo: "aprendido",
    entrada: "frase genérica sem dados pessoais",
    intencao: "pesquisa",
    motivo: "reformulação mencionando email pessoa@example.com"
  }),
  false,
  "O motivo também precisa passar pelo filtro de privacidade."
);
assert.equal(enviados.length, 0, "Nenhum evento sensível pode alcançar o endpoint.");
assert.equal(NLUNeural.enviarParaNuvem({
  tipo: "falha",
  entrada: "frase genérica",
  intencao: "pessoa@example.com"
}), false, "A intenção também não pode carregar PII.");
assert.equal(NLUNeural.enviarParaNuvem({
  tipo: "pessoa@example.com",
  entrada: "frase genérica",
  intencao: "pesquisa"
}), false, "O tipo também não pode carregar PII.");
assert.equal(NLUNeural.enviarParaNuvem({
  tipo: "falha",
  entrada: "explique como proteger senhas com autenticação multifator",
  motivo: "pergunta educativa sobre e-mail seguro"
}), true, "Conteúdo educativo sem credenciais/PII não deve ser bloqueado.");
assert.equal(enviados.length, 1);
enviados.length = 0;

assert.equal(
  NLUNeural.enviarParaNuvem({
    tipo: "falha",
    entrada: "uma frase genérica para melhorar a classificação",
    intencao: "pesquisa",
    motivo: "texto sem dados pessoais"
  }),
  true
);
assert.equal(enviados.length, 1, "Evento seguro deve ser enviado quando a nuvem foi configurada.");
assert.equal(enviados[0].payload.entrada, "uma frase genérica para melhorar a classificação");
assert.equal(
  NLUNeural.enviarParaNuvem({
    tipo: "falha",
    entrada: "segundo evento seguro",
    intencao: "pesquisa"
  }),
  false,
  "O limitador de frequência deve continuar ativo."
);
assert.equal(enviados.length, 1);
console.log("OK: eventos para nuvem bloqueiam e-mail, CPF, telefone, cartão, credenciais e PII no motivo; throttle preservado.");
