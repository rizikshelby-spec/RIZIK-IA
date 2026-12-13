import assert from "node:assert/strict";
import { Saber } from "../saber.js?v=84";

const validar = Saber.validarUrlPublica;
assert.equal(typeof validar, "function", "validador público deve estar disponível para os testes");

const permitidas = [
  "https://example.com/pagina",
  "http://example.org/",
  "https://subdominio.exemplo.com/artigo",
  "https://172.32.0.1/"
];
for (const url of permitidas) {
  assert.ok(validar(url), "URL pública legítima deveria ser aceita: " + url);
}

const bloqueadas = [
  "javascript:alert(1)",
  "file:///etc/passwd",
  "https://usuario:senha@example.com/",
  "http://localhost/",
  "http://painel.localhost/",
  "http://servidor.local/",
  "http://servidor.internal/",
  "http://servidor.home.arpa/",
  "http://127.0.0.1/",
  "http://127.1/",
  "http://127.0.0.1./",
  "http://localhost./",
  "http://2130706433/",
  "http://0x7f000001/",
  "http://10.0.0.1/",
  "http://172.16.0.1/",
  "http://172.31.255.255/",
  "http://192.168.1.1/",
  "http://169.254.169.254/",
  "http://100.64.0.1/",
  "http://198.18.0.1/",
  "http://224.0.0.1/",
  "http://[::1]/",
  "http://[fc00::1]/",
  "http://[fe80::1]/",
  "https://[::ffff:127.0.0.1]/"
];
for (const url of bloqueadas) {
  assert.equal(validar(url), null, "URL local, reservada ou insegura deveria ser bloqueada: " + url);
}

assert.equal(validar(""), null);
assert.equal(validar("não é uma URL"), null);
console.log("OK: URLs HTTP(S) públicas aceitas; esquemas perigosos, credenciais, hosts locais, IPv4 reservados e literais IPv6 bloqueados.");
