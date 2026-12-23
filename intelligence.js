/* BACH AI 4.1 — inteligência e raciocínio aritmético local
 * Calculadora segura: parser próprio, sem eval() ou Function().
 * Corrigida para não bloquear perguntas normais, jogos nem conversão de unidades.
 */

function parseExpression(expression) {
  if (typeof expression !== "string" || expression.length > 120) {
    throw new Error("A expressão é vazia ou longa demais.");
  }

  const source = expression
    .replace(/,/g, ".")
    .replace(/(\d+(?:\.\d+)?)\s*%\s*de\s*(\d+(?:\.\d+)?)/gi, "(($1/100)*$2)")
    .replace(/[×x]/gi, "*")
    .replace(/÷/g, "/")
    .replace(/(\d+(?:\.\d+)?)\s*%/g, "($1/100)")
    .replace(/\s+/g, "");

  if (!source || !/^[0-9.+*/^()\-]+$/.test(source)) {
    throw new Error("Use números, parênteses e +, -, ×, ÷, ^ ou %.");
  }

  const tokens = source.match(/\d+(?:\.\d+)?|[()+\-*/^]/g) || [];

  if (tokens.join("") !== source) {
    throw new Error("Não consegui interpretar a expressão.");
  }

  if (tokens.length > 60) {
    throw new Error("A expressão tem operações demais.");
  }

  let index = 0;

  const peek = () => tokens[index];
  const take = () => tokens[index++];

  function primary() {
    const token = take();

    if (token === "(") {
      const value = addition();

      if (take() !== ")") {
        throw new Error("Faltou fechar um parêntese.");
      }

      return value;
    }

    if (token === undefined || !/^\d+(?:\.\d+)?$/.test(token)) {
      throw new Error("Não consegui interpretar a expressão: esperava um número ou parêntese.");
    }

    return Number(token);
  }

  function power() {
    const base = primary();

    if (peek() === "^") {
      take();

      const exponent = unary();

      if (Math.abs(exponent) > 100) {
        throw new Error("Expoente muito grande.");
      }

      return Math.pow(base, exponent);
    }

    return base;
  }

  function unary() {
    if (peek() === "+") {
      take();
      return unary();
    }

    if (peek() === "-") {
      take();
      return -unary();
    }

    return power();
  }

  function multiplication() {
    let value = unary();

    while (peek() === "*" || peek() === "/") {
      const op = take();
      const right = unary();

      if (op === "/" && right === 0) {
        throw new Error("Não é possível dividir por zero.");
      }

      value = op === "*" ? value * right : value / right;
    }

    return value;
  }

  function addition() {
    let value = multiplication();

    while (peek() === "+" || peek() === "-") {
      const op = take();
      const right = multiplication();

      value = op === "+" ? value + right : value - right;
    }

    return value;
  }

  const result = addition();

  if (index !== tokens.length) {
    throw new Error("Há símbolos sobrando na expressão.");
  }

  if (!Number.isFinite(result) || Math.abs(result) > 1e15) {
    throw new Error("O resultado ficou fora do limite seguro.");
  }

  return Number(result.toPrecision(12));
}

function formatNumber(value) {
  return value.toLocaleString("pt-BR", {
    maximumFractionDigits: 10
  });
}

function compareFractionsFromText(text) {
  const raw=String(text||"").trim();
  const normalized=raw.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  if(!/\b(compare|comparar|maior|menor|ordene|ordem|diferenca|fracao|fracoes)\b/.test(normalized))return null;
  const fractions=raw.match(/[+-]?\d+\s*\/\s*[+-]?\d+/g)||[];
  if(fractions.length!==2)return null;
  try{
    const result=compareFractions(fractions[0],fractions[1]);
    if(result.order===0){
      return "🔢 "+fractions[0]+" e "+fractions[1]+" são frações equivalentes. Ambas valem "+formatNumber(result.leftValue)+".";
    }
    const larger=result.order>0?fractions[0]:fractions[1];
    const smaller=result.order>0?fractions[1]:fractions[0];
    return "🔢 "+larger+" é maior que "+smaller+". Valores: "+
      fractions[0]+" = "+formatNumber(result.leftValue)+"; "+
      fractions[1]+" = "+formatNumber(result.rightValue)+".";
  }catch(error){
    return "Não consegui comparar as frações: "+String(error?.message||"formato inválido");
  }
}

function handle(text) {
  const raw = String(text || "").trim();
  const fractionAnswer=compareFractionsFromText(raw);
  if(fractionAnswer)return fractionAnswer;


  const explicitCmd = raw.match(/^\/(?:calc|calcular)\s*:?\s*(.+)$/i);
  const naturalCmd = raw.match(/^(?:calcule|calcular|resolva|resolver|quanto\s+(?:é|e))\s*:?\s*(.+)$/i);

  let expression = explicitCmd
    ? explicitCmd[1].trim()
    : naturalCmd
      ? naturalCmd[1].trim()
      : null;

  const isBareMath =
    !expression &&
    /^[\d\s()+\-*/^×÷x%,.?]+$/.test(raw) &&
    /\d/.test(raw) &&
    /[+\-*/^×÷%]/.test(raw);

  if (isBareMath) {
    expression = raw;
  }

  if (!expression) return null;

  expression = expression.replace(/[?!.]+$/, "").trim();

  try {
    const result = parseExpression(expression);
    return "🔢 " + expression + " = " + formatNumber(result);
  } catch (error) {
    return explicitCmd
      ? "Não consegui calcular: " + error.message
      : null;
  }
}

function normalizeFraction(numerator, denominator) {
  let n, d;
  try {
    n = BigInt(String(numerator));
    d = BigInt(String(denominator));
  } catch {
    throw new Error("Use numeradores e denominadores inteiros.");
  }
  if (d === 0n) throw new Error("O denominador de uma fração não pode ser zero.");
  return d < 0n ? [-n, -d] : [n, d];
}

function parseFraction(value) {
  let numerator, denominator;
  if (Array.isArray(value) && value.length === 2) {
    [numerator, denominator] = value;
  } else if (value && typeof value === "object") {
    numerator = value.numerator;
    denominator = value.denominator;
  } else if (typeof value === "string" || (typeof value === "number" && Number.isFinite(value))) {
    const source = String(value).trim();
    const fraction = source.match(/^([+-]?\d+)\s*\/\s*([+-]?\d+)$/);
    if (fraction) {
      numerator = fraction[1];
      denominator = fraction[2];
    } else {
      const decimal = source.match(/^([+-]?\d+)(?:\.(\d+))?$/);
      if (!decimal) throw new Error("Informe uma fração como 3/4 ou um número.");
      const digits = decimal[2] || "";
      numerator = decimal[1] + digits;
      denominator = "1" + "0".repeat(digits.length);
    }
  } else {
    throw new Error("Formato de fração inválido.");
  }
  const [n, d] = normalizeFraction(numerator, denominator);
  return { n, d };
}

// Compatível com as duas APIs: quatro inteiros retornam -1/0/1;
// duas frações retornam a comparação detalhada usada pelo resolvedor de texto.
function compareFractions(left, right, rightNumerator, rightDenominator) {
  const a = arguments.length >= 4
    ? (() => { const [n, d] = normalizeFraction(left, right); return { n, d }; })()
    : parseFraction(left);
  const b = arguments.length >= 4
    ? (() => { const [n, d] = normalizeFraction(rightNumerator, rightDenominator); return { n, d }; })()
    : parseFraction(right);
  const crossA = a.n * b.d;
  const crossB = b.n * a.d;
  const order = crossA < crossB ? -1 : crossA > crossB ? 1 : 0;
  if (arguments.length >= 4) return order;
  return {
    order,
    relation: order < 0 ? "menor" : order > 0 ? "maior" : "igual",
    leftValue: Number(a.n) / Number(a.d),
    rightValue: Number(b.n) / Number(b.d)
  };
}

export const Intelligence = {
  handle,
  calculate: parseExpression,
  compareFractions,
  compareFractionsFromText
};
