/* BACH — cálculo conferível local. Computação de verdade, não mensagem
 * pronta: o resultado é calculado da entrada e pode ser conferido. */
function norm(t) {
  return String(t ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/^explique de forma breve:\s*/, "").trim();
}
const fmt = (v) => Number.isInteger(v) ? String(v)
  : String(Math.round(v * 10000) / 10000).replace(".", ",");
const R = (texto) => ({ texto, origem: "🧮 cálculo local conferível" });

function responder(texto) {
  const n = norm(texto);
  let m;
  if ((m = n.match(/(\d+(?:[.,]\d+)?)\s*ao quadrado/))) { const a = Number(m[1].replace(",", ".")); return R(`${m[1]} ao quadrado = ${fmt(a * a)}.`); }
  if ((m = n.match(/metade de\s*(\d+(?:[.,]\d+)?)/))) { const a = Number(m[1].replace(",", ".")); return R(`Metade de ${m[1]} = ${fmt(a / 2)}.`); }
  if ((m = n.match(/dobro de\s*(\d+(?:[.,]\d+)?)/))) { const a = Number(m[1].replace(",", ".")); return R(`Dobro de ${m[1]} = ${fmt(a * 2)}.`); }
  if ((m = n.match(/(\d+(?:[.,]\d+)?)\s*%\s*de\s*(\d+(?:[.,]\d+)?)/))) { const a = Number(m[1].replace(",", ".")), b = Number(m[2].replace(",", ".")); return R(`${m[1]}% de ${m[2]} = ${fmt(a / 100 * b)}.`); }
  if ((m = n.match(/(\d+)\s*\/\s*(\d+)\s*em decimal/))) return R(`${m[1]}/${m[2]} em decimal = ${fmt(Number(m[1]) / Number(m[2]))}.`);
  if ((m = n.match(/perimetro de quadrado de lado\s*(\d+(?:[.,]\d+)?)/))) { const a = Number(m[1].replace(",", ".")); return R(`Perímetro do quadrado de lado ${m[1]} = ${fmt(4 * a)}.`); }
  if ((m = n.match(/area de (?:retangulo|quadrado)\s*(\d+(?:[.,]\d+)?)\s*por\s*(\d+(?:[.,]\d+)?)/))) { const a = Number(m[1].replace(",", ".")), b = Number(m[2].replace(",", ".")); return R(`Área = ${m[1]} × ${m[2]} = ${fmt(a * b)}.`); }
  if ((m = n.match(/(\d+)\s+caixas com\s+(\d+)/))) return R(`${m[1]} caixas com ${m[2]} em cada uma = ${Number(m[1]) * Number(m[2])} no total.`);
  m = n.match(/(-?\d+(?:[.,]\d+)?)\s*(mais|menos|vezes|dividido por|\+|-|\*|x|\/)\s*(-?\d+(?:[.,]\d+)?)/);
  if (!m) return null;
  const a = Number(m[1].replace(",", ".")), b = Number(m[3].replace(",", ".")), op = m[2];
  let v;
  if (op === "mais" || op === "+") v = a + b;
  else if (op === "menos" || op === "-") v = a - b;
  else if (op === "vezes" || op === "*" || op === "x") v = a * b;
  else { if (b === 0) return R("Não dá para dividir por zero."); v = a / b; }
  return R(`${m[1]} ${op} ${m[3]} = ${fmt(v)}.`);
}
export const BACHCalculo = { responder };
