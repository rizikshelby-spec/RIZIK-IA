import assert from "node:assert/strict";

const memoria = new Map();
let falharGravacaoConsentimento = false;
globalThis.localStorage = {
  getItem: key => memoria.has(key) ? memoria.get(key) : null,
  setItem: (key, value) => {
    if (falharGravacaoConsentimento && key === "bach_cloud_consent_v1") throw new Error("storage bloqueado");
    memoria.set(key, String(value));
  },
  removeItem: key => {
    if (falharGravacaoConsentimento && key === "bach_cloud_consent_v1") throw new Error("storage bloqueado");
    memoria.delete(key);
  }
};
globalThis.sessionStorage = {
  getItem: key => memoria.has("session:" + key) ? memoria.get("session:" + key) : null,
  setItem: (key, value) => memoria.set("session:" + key, String(value)),
  removeItem: key => memoria.delete("session:" + key)
};

const posts = [];
globalThis.fetch = async (url, options = {}) => {
  const destino = String(url);
  if (destino.endsWith("/evento")) {
    posts.push({ url: destino, options });
    return { ok: true, status: 200, json: async () => ({ ok: true }) };
  }
  // O teste não depende de pesos remotos nem de uma API externa.
  return { ok: false, status: 404, json: async () => null };
};

const { NLUNeural } = await import("../nlu_neural.js?v=84");
const endpoint = "https://bach-privacy-test.example";

assert.equal(NLUNeural.getCloudConsent(), false, "consentimento deve começar desligado");
assert.match(NLUNeural.comando("/nuvem status", false), /PAUSADO/);

const configurado = NLUNeural.comando("/nuvem " + endpoint, true);
assert.match(configurado, /Nenhuma mensagem será enviada automaticamente/);
assert.equal(NLUNeural.getCloudUrl(), endpoint);
assert.equal(NLUNeural.getCloudConsent(), false, "configurar endpoint não autoriza envios");

NLUNeural.enviarParaNuvem({ tipo: "teste", entrada: "mensagem sem consentimento" });
assert.equal(posts.length, 0, "não pode enviar sem consentimento");

falharGravacaoConsentimento = true;
assert.match(NLUNeural.comando("/nuvem consentir", false), /Não consegui salvar seu consentimento/);
assert.equal(NLUNeural.getCloudConsent(), false, "falha de armazenamento deve manter envio bloqueado");
NLUNeural.enviarParaNuvem({ tipo: "teste", entrada: "storage bloqueado" });
assert.equal(posts.length, 0, "falha ao persistir consentimento deve falhar de forma fechada");
falharGravacaoConsentimento = false;

assert.match(NLUNeural.comando("/nuvem consentir", false), /Consentimento ativado/);
assert.equal(NLUNeural.getCloudConsent(), true, "consentimento explícito deve ativar apenas este aparelho");

// Campos sensíveis devem bloquear o POST, estejam no texto, na intenção ou no motivo.
const sensiveis = [
  { entrada: "contato pessoa@example.com" },
  { entrada: "CPF 123.456.789-09" },
  { entrada: "meu telefone 11987654321" },
  { entrada: "senha=MinhaSenhaSecreta123" },
  { entrada: "token=ghp_abcdefghijklmnopqrstuvwxyz123456" },
  { motivo: "reformulado para pessoa@example.com" },
  { intencao: "token=segredo123456789" }
];
for (const item of sensiveis) {
  NLUNeural.enviarParaNuvem({
    tipo: "teste",
    entrada: item.entrada || "texto comum de teste",
    intencao: item.intencao || "conversa_geral",
    motivo: item.motivo || "teste"
  });
}
assert.equal(posts.length, 0, "texto sensível em qualquer campo não pode ser enviado");

NLUNeural.enviarParaNuvem({
  tipo: "evento",
  entrada: "Como faço para organizar meus estudos?",
  intencao: "conversa_geral",
  motivo: "nao-entendeu"
});
assert.equal(posts.length, 1, "texto comum deve ser enviado somente após consentimento");
assert.equal(posts[0].url, endpoint + "/evento");
assert.equal(posts[0].options.method, "POST");
const payload = JSON.parse(posts[0].options.body);
assert.equal(payload.entrada, "Como faço para organizar meus estudos?");
assert.equal(payload.intencao, "conversa_geral");

falharGravacaoConsentimento = true;
assert.match(NLUNeural.comando("/nuvem revogar", false), /navegador não permitiu salvar a revogação/);
assert.equal(NLUNeural.getCloudConsent(), false, "falha ao gravar revogação deve bloquear na sessão atual");
await new Promise(resolve => setTimeout(resolve, 2100));
NLUNeural.enviarParaNuvem({ tipo: "teste", entrada: "mensagem após revogação com storage bloqueado" });
assert.equal(posts.length, 1, "falha ao gravar revogação deve impedir novos envios nesta sessão");

falharGravacaoConsentimento = false;
assert.match(NLUNeural.comando("/nuvem consentir", false), /Consentimento ativado/);
assert.match(NLUNeural.comando("/nuvem revogar", false), /Consentimento revogado/);
assert.equal(NLUNeural.getCloudConsent(), false);
await new Promise(resolve => setTimeout(resolve, 2100));
NLUNeural.enviarParaNuvem({ tipo: "teste", entrada: "mensagem após revogação" });
assert.equal(posts.length, 1, "revogação persistida deve impedir novos envios");

NLUNeural.comando("/nuvem consentir", false);
assert.equal(NLUNeural.getCloudConsent(), true);
NLUNeural.comando("/nuvem https://bach-privacy-test-2.example", true);
assert.equal(NLUNeural.getCloudUrl(), "https://bach-privacy-test-2.example");
assert.equal(NLUNeural.getCloudConsent(), false, "mudar endpoint deve exigir novo consentimento");

NLUNeural.comando("/nuvem consentir", false);
NLUNeural.comando("/nuvem off", false);
assert.equal(NLUNeural.getCloudUrl(), "");
assert.equal(NLUNeural.getCloudConsent(), false, "off deve limpar endpoint e consentimento");

assert.match(NLUNeural.comando("/nuvem http://nao-seguro.example", true), /HTTPS/);
assert.equal(NLUNeural.getCloudUrl(), "");

console.log("OK: envio remoto exige consentimento local, revogação funciona, mudança de endpoint revoga autorização e PII é bloqueada em todos os campos.");
