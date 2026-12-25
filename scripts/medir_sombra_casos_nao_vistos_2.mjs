import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { medirPortas, PORTAS_ESTAGIO_ZERO } from "../bach_evidencia_sombra.js";

// Segundo conjunto novo, rotulado antes de rodar. O detector foi ampliado
// com desenvolvimento separado e não é ajustado nestes casos depois do
// resultado. Sem avaliação de 200 e sem casos congelados.
const caminho = new URL("./casos_sombra_nao_vistos_2_20261225.json", import.meta.url);
const bruto = readFileSync(caminho);
const sha256 = createHash("sha256").update(bruto).digest("hex");
const { manifesto, casos } = JSON.parse(bruto.toString("utf8"));

const referencia = new Date(Date.UTC(2026, 11, 25));
const medicao = medirPortas(casos, { referencia });

console.log(JSON.stringify({
  manifesto,
  sha256DoArquivoDeCasos: sha256,
  portasDecididas: PORTAS_ESTAGIO_ZERO,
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
  erros: medicao.falhas,
}, null, 2));
