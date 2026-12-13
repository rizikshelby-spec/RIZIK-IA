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
const validarUrlNuvem = NLUNeural.validarUrlNuvem;
assert.equal(validarUrlNuvem("https://bach-nuvem.workers.dev"), "https://bach-nuvem.workers.dev");
assert.equal(validarUrlNuvem("https://bach-cloud.example/worker"), "https://bach-cloud.example/worker",
  "Domínio de teste HTTPS com DNS deve permanecer aceito.");
for (const url of [
  "http://bach-nuvem.workers.dev",
  "https://127.0.0.1",
  "https://10.0.0.4",
  "https://192.168.1.20",
  "https://169.254.169.254",
  "https://[::1]",
  "https://[fd00::1]",
  "https://[fe80::1]",
  "https://usuario:senha@bach-nuvem.workers.dev",
  "https://bach-nuvem.workers.dev:8443",
  "https://minha-maquina.localhost",
  "https://servico.test",
  "https://servico.invalid"
]) {
  assert.equal(validarUrlNuvem(url), "", "URL local/privada/insegura deve ser rejeitada: " + url);
}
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
assert.equal(enviados.length, 1, "O conteúdo educativo seguro deve gerar exatamente um evento.");
assert.equal(enviados[0].payload.entrada, "explique como proteger senhas com autenticação multifator");
assert.equal(enviados[0].payload.motivo, "pergunta educativa sobre e-mail seguro");

assert.equal(
  NLUNeural.enviarParaNuvem({
    tipo: "falha",
    entrada: "uma frase genérica para melhorar a classificação",
    intencao: "pesquisa",
    motivo: "texto sem dados pessoais"
  }),
  false,
  "O limitador de frequência deve bloquear eventos seguidos, mesmo quando ambos são seguros."
);
assert.equal(enviados.length, 1, "O throttle deve evitar o segundo envio.");
console.log("OK: eventos para nuvem bloqueiam e-mail, CPF, telefone, cartão, credenciais e PII no motivo; throttle preservado.");
