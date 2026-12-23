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

function compareFractions(raw) {
  const source=String(raw||"").trim();
  const fractionTokens=source.match(/-?\d+\s*\/\s*\d+/g)||[];
  if(fractionTokens.length!==2)return null;
  const folded=source.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  if(!/\b(compare|comparar|maior|menor|ordene|ordem|diferenca|fracao|fracoes)\b/.test(folded))return null;
  const parse=value=>{
    const parts=value.split("/").map(item=>Number(item.trim()));
    if(parts.length!==2||!parts.every(Number.isSafeInteger)||parts[1]<=0)return null;
    if(Math.abs(parts[0])>1000000000||parts[1]>1000000000)return null;
    return {numerator:parts[0],denominator:parts[1],value:parts[0]/parts[1]};
  };
  const left=parse(fractionTokens[0]),right=parse(fractionTokens[1]);
  if(!left||!right)return "Não consegui comparar as frações: use denominadores inteiros positivos.";
  const crossLeft=BigInt(left.numerator)*BigInt(right.denominator);
  const crossRight=BigInt(right.numerator)*BigInt(left.denominator);
  const comparison=crossLeft===crossRight?"equivalente":crossLeft>crossRight?"maior":"menor";
  const fmt=value=>Number(value.toPrecision(8)).toLocaleString("pt-BR",{maximumFractionDigits:8});
  if(comparison==="equivalente") {
    return "🔢 "+fractionTokens[0]+" e "+fractionTokens[1]+" são frações equivalentes (ambas valem "+fmt(left.value)+"). Produto cruzado: "+crossLeft+" = "+crossRight+".";
  }
  const larger=comparison==="maior"?fractionTokens[0]:fractionTokens[1];
  const smaller=comparison==="maior"?fractionTokens[1]:fractionTokens[0];
  return "🔢 "+larger+" é maior que "+smaller+". Valores: "+fractionTokens[0]+" = "+fmt(left.value)+"; "+fractionTokens[1]+" = "+fmt(right.value)+". Comparação por produto cruzado: "+crossLeft+" "+(comparison==="maior"?">":"<")+" "+crossRight+".";
}

function handle(text) {
  const raw = String(text || "").trim();
  const fractionAnswer=compareFractions(raw);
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

export const Intelligence = {
  handle,
  calculate: parseExpression,
  compareFractions
};
