import assert from "node:assert/strict";
import {
  BACHCapacidadesAmpliadas as Cap,
} from "../capacidades_ampliadas.js";

// Raciocínio: decomposição com verificação e domínios detectados.
const plano = Cap.decomporObjetivo(
  "Pesquisar fontes sobre memória de conversas e depois implementar o código e testar"
);
assert.ok(plano.dominios.includes("memoria"));
assert.ok(plano.dominios.includes("codigo"));
assert.ok(plano.passos.length >= 4);
assert.ok(plano.passos.every((p) => p.verificacao.length > 10));
assert.equal(plano.passos[plano.passos.length - 1].tipo, "verificacao");

// Dependências: ordem topológica e ciclo detectado.
const ordem = Cap.ordenarPorDependencias([
  { id: "c", dependeDe: ["b"] },
  { id: "a", dependeDe: [] },
  { id: "b", dependeDe: ["a"] },
]).map((p) => p.id);
assert.deepEqual(ordem, ["a", "b", "c"]);
assert.throws(
  () => Cap.ordenarPorDependencias([
    { id: "a", dependeDe: ["b"] },
    { id: "b", dependeDe: ["a"] },
  ]),
  /circular/
);

// Evidências: concordância sobe a confiança; contradição é apontada.
const evidencias = Cap.avaliarEvidencias([
  { titulo: "A", texto: "A memória episódica guarda decisões e planos da conversa.", confiabilidade: 0.9 },
  { titulo: "B", texto: "Decisões e planos ficam guardados na memória episódica da conversa.", confiabilidade: 0.85 },
  { titulo: "C", texto: "A memória episódica não guarda decisões nem planos da conversa.", confiabilidade: 0.4 },
]);
assert.ok(evidencias.confianca > 0.3);
assert.ok(evidencias.contradicoes.length >= 1, "contradição deveria ser apontada");
assert.equal(Cap.avaliarEvidencias([]).nivel, "sem-evidencia");

// Verificação de resposta contra requisitos.
assert.equal(Cap.verificarResposta("A memória guarda decisões.", {
  deveConter: ["memória", "decisões"],
}).ok, true);
const reprovada = Cap.verificarResposta("Resposta curta.", {
  deveConter: ["fontes"],
  minCaracteres: 80,
});
assert.equal(reprovada.ok, false);
assert.ok(reprovada.problemas.length >= 2);

// Código: análise estática encontra funções, riscos e sugere testes.
const analise = Cap.analisarCodigo(
  "function somar(a, b) { return a + b; }\nconst dobro = (n) => n * 2;\n// TODO: validar\neval('1+1');",
  { nomeArquivo: "exemplo.js" }
);
assert.equal(analise.linguagem, "javascript");
assert.ok(analise.funcoes.includes("somar"));
assert.ok(analise.funcoes.includes("dobro"));
assert.ok(analise.riscos.some((r) => r.includes("eval")));
assert.ok(analise.testesSugeridos.length >= 2);
assert.equal(Cap.detectarLinguagem("def soma(a, b):\n    return a + b"), "python");

// Conhecimento: TF-IDF recupera o documento certo, com fonte e trecho.
const indice = Cap.criarIndiceConhecimento([
  { id: "1", titulo: "Memória", fonte: "docs/memoria.md", texto: "A memória de conversas guarda fatos, decisões e tarefas abertas do usuário." },
  { id: "2", titulo: "Voz", fonte: "docs/voz.md", texto: "A síntese de voz transforma texto em fala com pausas naturais." },
  { id: "3", titulo: "Imagem", fonte: "docs/imagem.md", texto: "A análise de imagem mede brilho, contraste e cores dominantes dos pixels." },
]);
const achados = indice.buscar("como a memória guarda decisões da conversa?");
assert.equal(achados[0].id, "1");
assert.equal(achados[0].fonte, "docs/memoria.md");
assert.ok(achados[0].trecho.includes("memória"));
indice.adicionar({ id: "4", titulo: "Ferramentas", fonte: "docs/ferramentas.md", texto: "Ferramentas de escrita exigem confirmação e geram auditoria." });
assert.equal(indice.total(), 4);
assert.equal(indice.buscar("confirmação para ferramentas de escrita")[0].id, "4");

// Ferramentas: permissão, validação, timeout, lote com dependência e auditoria.
const registro = Cap.criarRegistroFerramentas();
registro.registrar("buscar", {
  descricao: "Busca local",
  permissao: "leitura",
  parametros: { termo: { tipo: "texto", obrigatorio: true } },
  executar: async ({ termo }) => `resultado para ${termo}`,
});
registro.registrar("apagar", {
  descricao: "Apaga registro",
  permissao: "destrutiva",
  parametros: { id: { tipo: "numero", obrigatorio: true } },
  executar: async ({ id }) => `apagado ${id}`,
});
registro.registrar("lenta", {
  permissao: "leitura",
  timeoutMs: 60,
  executar: () => new Promise((resolve) => setTimeout(() => resolve("tarde"), 500)),
});
assert.equal((await registro.executar("buscar", { termo: "memória" })).resultado, "resultado para memória");
assert.equal((await registro.executar("buscar", {})).ok, false);
const semConfirmacao = await registro.executar("apagar", { id: 7 });
assert.equal(semConfirmacao.precisaConfirmacao, true);
assert.equal((await registro.executar("apagar", { id: 7 }, { confirmado: true })).resultado, "apagado 7");
assert.match((await registro.executar("lenta")).erro, /tempo limite/);
const lote = await registro.executarLote([
  { id: "segunda", ferramenta: "buscar", argumentos: { termo: "voz" }, dependeDe: ["primeira"] },
  { id: "primeira", ferramenta: "buscar", argumentos: { termo: "imagem" } },
]);
assert.ok(lote.primeira.ok && lote.segunda.ok);
assert.ok(registro.auditoria().length >= 6);
assert.ok(registro.listar().every((f) => !("executar" in f)));

// Memória de conversas: fatos, recuperação, contexto, esquecimento e segredo.
let relogio = 1_700_000_000_000;
const memoria = Cap.criarMemoriaConversa({ agora: () => relogio });
memoria.registrar("usuario", "Meu nome é Fernan e eu prefiro respostas diretas em português.");
relogio += 60_000;
memoria.registrar("usuario", "Meu projeto é a BACH. Decidimos usar memória local no aparelho.");
relogio += 60_000;
memoria.registrar("assistente", "Combinado: memória local, sem enviar a conversa para a rede.");
memoria.registrar("usuario", "Preciso testar a voz amanhã. Minha senha: segredo123");
assert.ok(memoria.fatos().some((f) => f.tipo === "nome" && f.valor === "Fernan"));
assert.ok(memoria.fatos().some((f) => f.tipo === "preferencia"));
assert.ok(memoria.fatos().some((f) => f.tipo === "projeto"));
assert.ok(!JSON.stringify(memoria.mensagens()).includes("segredo123"), "segredo não pode ficar guardado");
assert.ok(memoria.recuperar("o que decidimos sobre a memória local?").length >= 1);
assert.match(memoria.contextoParaPrompt("qual é meu projeto?"), /BACH/);
assert.ok(memoria.resumir().length > 20);
const exportado = memoria.exportar();
const restaurada = Cap.criarMemoriaConversa({ agora: () => relogio });
restaurada.importar(exportado);
assert.equal(restaurada.fatos().length, memoria.fatos().length);
assert.ok(memoria.esquecer("voz") >= 1);
assert.ok(!JSON.stringify(memoria.mensagens()).includes("testar a voz"));

// Imagem: pixels sintéticos (metade vermelha, metade azul) com borda no meio.
const largura = 40;
const altura = 20;
const dados = new Uint8ClampedArray(largura * altura * 4);
for (let y = 0; y < altura; y++) {
  for (let x = 0; x < largura; x++) {
    const i = (y * largura + x) * 4;
    if (x < largura / 2) { dados[i] = 220; dados[i + 1] = 30; dados[i + 2] = 30; }
    else { dados[i] = 30; dados[i + 1] = 60; dados[i + 2] = 220; }
    dados[i + 3] = 255;
  }
}
const imagem = Cap.analisarPixels({ largura, altura, dados });
assert.equal(imagem.orientacao, "paisagem");
assert.ok(imagem.coresDominantes.length >= 2);
assert.ok(imagem.coresDominantes.some((c) => c.nome.includes("vermelho")));
assert.ok(imagem.coresDominantes.some((c) => c.nome.includes("azul")));
assert.ok(imagem.densidadeBordas > 0);
assert.match(imagem.escopo, /não identifica/);
assert.throws(() => Cap.analisarPixels({ largura: 2, altura: 2, dados: [] }), /RGBA/);

// Voz: preparação de fala, comandos e adaptador com dublês.
const trechos = Cap.prepararFala("Veja https://exemplo.com e o código `somar()`. Custou R$ 50, ou 10% a mais!");
assert.ok(trechos.length >= 1);
assert.ok(!trechos.map((t) => t.texto).join(" ").includes("https://"));
assert.ok(trechos.map((t) => t.texto).join(" ").includes("por cento"));
assert.equal(Cap.interpretarComandoVoz("mais devagar").comando, "mais-devagar");
assert.equal(Cap.interpretarComandoVoz("para").comando, "parar");
assert.equal(Cap.interpretarComandoVoz("me explica memória de conversas com calma").comando, null);

const faladas = [];
const voz = Cap.criarAdaptadorVoz({
  sintese: { speak: (u) => faladas.push(u.text), cancel: () => faladas.push("[cancelado]") },
  criarReconhecimento: () => ({
    start() {
      this.onresult({ results: [[{ transcript: "repete" }]] });
    },
  }),
});
assert.equal(voz.falar("Olá, Fernan. Tudo bem?").ok, true);
assert.ok(faladas.length >= 1);
const ouvido = await voz.ouvir();
assert.equal(ouvido.comando, "repetir");
const semSuporte = Cap.criarAdaptadorVoz();
assert.equal(semSuporte.falar("oi").ok, false);
assert.equal((await semSuporte.ouvir()).ok, false);

// Orquestração completa: plano + ferramenta + verificação + memória.
const tarefa = await Cap.executarTarefa({
  objetivo: "Pesquisar conhecimento sobre voz e depois resumir",
  registro,
  chamadas: [{ id: "busca", ferramenta: "buscar", argumentos: { termo: "voz" } }],
  memoria: restaurada,
  rascunhoResposta: "A voz transforma texto em fala com pausas naturais.",
  requisitos: { deveConter: ["voz", "fala"] },
});
assert.equal(tarefa.resumo.chamadasOk, 1);
assert.equal(tarefa.resumo.respostaAprovada, true);
assert.ok(tarefa.plano.passos.length >= 3);

console.log(
  "Capacidades ampliadas: raciocínio, código, conhecimento, ferramentas, " +
  "memória, imagem, voz e orquestração validados."
);
