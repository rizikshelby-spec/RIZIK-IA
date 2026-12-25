import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  BACHSombraEstagioZero as Sombra,
  PORTAS_ESTAGIO_ZERO,
} from "../bach_evidencia_sombra.js";
import { auditarSemIAExterna } from "../capacidades_avancadas.js";

// Regra só BACH também neste módulo.
const fonte = readFileSync(new URL("../bach_evidencia_sombra.js", import.meta.url), "utf8");
assert.equal(auditarSemIAExterna(fonte).ok, true);

// Casos rotulados de desenvolvimento. Não é a avaliação de 200.
// Casos congelados não entram aqui.
const conta = [
  "quanto é 12 + 30?", "quanto dá 7 * 8?", "calcula 144 / 12",
  "quanto fica 15% de 200?", "some 45 e 55, quanto dá?", "9 x 9 é quanto?",
  "quanto é 100 - 37?", "multiplica 6 por 7, quanto dá?", "divide 81 por 9, quanto fica?",
  "quanto é 2,5 + 2,5?", "18 ÷ 3 é quanto?", "quanto dá 25% de 80?",
  "calcula 13 * 3 + 1", "quanto é 1000 / 8?", "7 + 8 + 9 é quanto?",
  "quanto fica 60 - 15?", "calcula 4 x 25", "quanto é 33% de 300?",
  "soma de 120 e 80, quanto dá?", "quanto dá 5 * 5 * 5?",
].map((mensagem) => ({ mensagem, tipo: "conta" }));

const data = [
  "que dia é amanhã?", "que dia cai daqui a 10 dias?", "quantos dias faltam para 10/01?",
  "quando é a próxima sexta?", "qual é a data de depois de amanhã?",
  "em que dia cai daqui a 2 semanas?", "que dia é daqui a 3 dias?",
  "quantos dias tem até 25/12?", "quando vai ser a próxima segunda?",
  "que dia é semana que vem?", "qual é a data daqui a 1 mês?",
  "que dia cai 15/03?", "quantos dias faltam até amanhã?",
  "quando é a próxima quarta?", "que dia é depois de amanhã?",
  "em que dia cai daqui a 5 dias?", "qual é a data da próxima quinta?",
  "que dia é daqui a 7 dias?", "quantos dias até a próxima terça?",
  "quando cai daqui a 4 semanas?",
].map((mensagem) => ({ mensagem, tipo: "data" }));

const regra = [
  "descobre a regra: 1→3, 2→5, 3→7, 4→9",
  "qual é a regra de 1->2, 2->4, 3->6, 4->8?",
  "1→1, 2→4, 3→9, 4→16, qual é o padrão?",
  "descubra a regra: 0→1, 1→3, 2→5, 3→7",
  "qual é a regra: 2→6, 3→9, 4→12, 5→15?",
  "1->5, 2->7, 3->9, 4->11, descobre a regra",
  "descobre o padrão: 1→2, 2→3, 3→4, 4→5",
  "qual é a regra de 5→10, 6→12, 7→14, 8→16?",
  "0→0, 1→1, 2→8, 3→27, qual é a regra?",
  "descobre a regra: 3→9, 4→16, 5→25, 6→36",
].map((mensagem) => ({ mensagem, tipo: "regra" }));

const conversaComum = [
  "oi, tudo bem?", "me conta uma piada", "o que é fotossíntese?",
  "amanhã eu vou viajar", "quem foi Santos Dumont?", "tenho dois gatos em casa",
  "ontem choveu muito aqui", "você gosta de música?", "me fala sobre o mar",
  "estou cansado hoje", "minha irmã faz aniversário em março", "que horas são aí?",
  "você sabe desenhar?", "conta uma história curta", "o céu está bonito hoje",
  "preciso descansar um pouco", "meu cachorro aprendeu um truque novo",
  "a aula de história foi boa", "quero aprender violão", "o café acabou aqui em casa",
  "você lembra do meu nome?", "fala sobre plantas da Amazônia", "hoje o dia rendeu",
  "meu time ganhou ontem", "a rua está movimentada", "quero viajar para a praia",
  "o livro que li era ótimo", "minha mãe faz bolo de cenoura", "está frio aí também?",
  "você prefere manhã ou noite?", "me indica um filme leve", "o ônibus atrasou de novo",
  "aprendi uma palavra nova hoje", "a reunião foi tranquila", "quero organizar meu quarto",
  "o gato dormiu no sofá", "fala sobre vulcões", "meu vizinho toca piano",
  "a feira estava cheia", "preciso comprar frutas", "o jardim floresceu",
  "você conhece poesia?", "meu aniversário é em junho", "a estrada estava vazia",
  "quero estudar mais cedo", "o mar estava calmo", "minha avó conta histórias boas",
  "o computador ligou rápido", "fala sobre o inverno", "estou com fome",
  "o parque fica perto daqui", "minha bicicleta quebrou", "você sabe nadar?",
  "a sopa ficou gostosa", "quero ver as estrelas hoje", "o trem passou agora",
  "meu amigo mora longe", "a escola fica na esquina", "fala sobre rios do Brasil",
  "estou feliz com a notícia", "o cachorro correu no parque", "quero aprender a cozinhar",
  "a janela estava aberta", "meu irmão joga futebol", "você gosta de chuva?",
  "a biblioteca estava silenciosa", "preciso de um guarda-chuva", "o sol nasceu cedo",
  "minha planta precisa de água", "fala sobre a Lua", "o bolo ainda está quente",
  "quero dormir mais cedo hoje", "a cidade acordou movimentada", "meu pai conserta carros",
  "você conhece o cerrado?", "a música tocou na rádio", "estou aprendendo a desenhar",
  "o rio passa atrás da casa", "minha prima vem visitar", "fala sobre abelhas",
  "o mercado abre cedo", "quero caminhar no fim da tarde", "a neve é bonita de ver",
  "meu caderno acabou", "você sabe assobiar?", "a ponte liga os dois bairros",
  "preciso regar as plantas", "o vento balançou as árvores", "minha tia mora no interior",
  "fala sobre o oceano", "estou com saudade de casa", "o pão saiu do forno",
  "quero ler antes de dormir", "a praça tem uma fonte", "meu relógio parou",
  "você conhece provérbios?", "a chuva molhou a calçada", "preciso arrumar a mochila",
  "o passarinho cantou cedo", "minha sala tem uma janela grande", "fala sobre montanhas",
  "estou animado para o passeio",
].map((mensagem) => ({ mensagem, tipo: null }));

assert.ok(conversaComum.length >= 100);

// Paráfrases e negativos difíceis, para não medir só o caminho óbvio.
const parafrases = [
  { mensagem: "me ajuda: quanto é trinta mais doze?", tipo: "conta" },
  { mensagem: "quanto fica quarenta dividido por cinco?", tipo: "conta" },
  { mensagem: "se eu tinha 50 reais e gastei 18, quanto sobrou? 50 - 18", tipo: "conta" },
  { mensagem: "que dia vai ser daqui a uma semana?", tipo: "data" },
  { mensagem: "faltam quantos dias para 25/12?", tipo: "data" },
  { mensagem: "na sequência 2, 4, 8, 16, qual é a regra?", tipo: "regra" },
  { mensagem: "amanhã tenho prova de matemática", tipo: null },
  { mensagem: "minha conta de luz chegou hoje", tipo: null },
  { mensagem: "a regra da casa é simples", tipo: null },
  { mensagem: "tenho 3 irmãos e 2 gatos", tipo: null },
  { mensagem: "o jogo terminou 2 a 1 para nós", tipo: null },
  { mensagem: "moro perto da rua 25 de março", tipo: null },
  { mensagem: "quantos anos você tem?", tipo: null },
  { mensagem: "minha data de aniversário é em junho", tipo: null },
];

const referencia = new Date(Date.UTC(2026, 11, 25));
const medicao = Sombra.medirPortas([...conta, ...data, ...regra, ...parafrases, ...conversaComum], { referencia });

console.log(JSON.stringify({
  casos: medicao.casos,
  positivos: medicao.positivos,
  negativos: medicao.negativos,
  revocacao: medicao.revocacao,
  revocacaoPorTipo: medicao.revocacaoPorTipo,
  falsoAcionamento: medicao.falsoAcionamento,
  falsosAcionamentos: medicao.falsosAcionamentos,
  latenciaP50Ms: medicao.latenciaP50Ms,
  latenciaP95Ms: medicao.latenciaP95Ms,
  portas: medicao.portas,
  aprovadoNasPortas: medicao.aprovadoNasPortas,
  falhas: medicao.falhas,
}, null, 2));

// Portas decididas pelo proprietário.
assert.ok(medicao.falsoAcionamento <= PORTAS_ESTAGIO_ZERO.falsoAcionamentoMaximo,
  `falso acionamento ${medicao.falsoAcionamento}`);
assert.ok(medicao.revocacao >= PORTAS_ESTAGIO_ZERO.revocacaoMinima,
  `revocação ${medicao.revocacao}`);
assert.ok(medicao.latenciaP95Ms <= PORTAS_ESTAGIO_ZERO.orcamentoMs,
  `latência p95 ${medicao.latenciaP95Ms} ms`);

// Sombra não muda resposta e não produz frase pronta para exibir.
const analise = Sombra.analisarEmSombra("quanto é 12 + 30?", { referencia });
assert.equal(analise.modo, "sombra");
assert.equal(analise.alterouResposta, false);
assert.equal("texto" in analise, false);
assert.equal("resposta" in analise, false);
assert.equal(analise.evidencias[0].valor, 42);
assert.ok(analise.dentroDoOrcamento);

const analiseData = Sombra.analisarEmSombra("que dia é daqui a 10 dias?", { referencia });
assert.equal(analiseData.evidencias[0].dataCalculada, "2027-01-04");
assert.equal(analiseData.evidencias[0].diasAte, 10);

const analiseRegra = Sombra.analisarEmSombra("descobre a regra: 1→3, 2→5, 3→7, 4→9", { referencia });
assert.equal(analiseRegra.evidencias[0].encontrada, true);
assert.equal(analiseRegra.evidencias[0].confereExemplos, true);

// Conversa comum não aciona.
assert.equal(Sombra.analisarEmSombra("amanhã eu vou viajar", { referencia }).acionaria, false);
assert.equal(Sombra.analisarEmSombra("tenho dois gatos em casa", { referencia }).acionaria, false);

// Registro resumido não guarda a conversa.
const registro = Sombra.criarRegistroSombra();
registro.registrar(analise);
registro.registrar(Sombra.analisarEmSombra("oi, tudo bem?", { referencia }));
const resumo = registro.resumo();
assert.equal(resumo.total, 2);
assert.equal(resumo.acionamentos, 1);
assert.equal(resumo.foraDoOrcamento, 0);

console.log("Estágio zero em sombra medido nas portas decididas, sem mudar resposta e sem frase pronta.");
