/* BACH AI — calculadora financeira local; sem API e sem provedor externo. */
function fmt(value){
 return Number(value.toFixed(2)).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
}
function parseBrazilNumber(value){
 let raw=String(value||"").replace(/[^\d,.-]/g,"");
 if(raw.includes(","))raw=raw.replace(/\./g,"").replace(",",".");
 else if((raw.match(/\./g)||[]).length>1||/\.\d{3}$/.test(raw))raw=raw.replace(/\./g,"");
 return Number(raw);
}
function findValues(raw){
 const all=[...raw.matchAll(/(?:\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)/g)];
 const rate=raw.match(/(\d+(?:[.,]\d+)?)\s*%/);
 const period=raw.match(/(\d+(?:[.,]\d+)?)\s*(?:per[ií]odos?|meses?|anos?|dias?|vezes?)/i);
 const capital=raw.match(/R\$\s*(\d[\d.,]*)|capital\s+(?:de|em)\s+(?:R\$\s*)?(\d[\d.,]*)|invest(?:ir|imento)?\s+(?:de|em)\s+(?:R\$\s*)?(\d[\d.,]*)/i);
 const amount=capital?capital.slice(1).find(Boolean):null;
 if(rate&&period&&amount)return {capital:parseBrazilNumber(amount),rate:parseBrazilNumber(rate[1]),periods:parseBrazilNumber(period[1])};
 if(all.length<3)return null;
 return {capital:parseBrazilNumber(all[0][0]),rate:parseBrazilNumber(all[1][0]),periods:parseBrazilNumber(all[2][0])};
}
function calculate(type,capital,rate,periods){
 const kind=String(type||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const amountCapital=Number(capital),percentage=Number(rate),count=Number(periods);
 if(!["simples","compostos"].includes(kind)||!(amountCapital>0)||percentage<0||!(count>=1)||count>1000||percentage>1000||!Number.isInteger(count))
  return "Confira o capital, a taxa e o número inteiro de períodos.";
 const fraction=percentage/100;
 const amount=kind==="simples"?amountCapital*(1+fraction*count):amountCapital*Math.pow(1+fraction,count);
 return "Cálculo local de juros "+kind+": "+fmt(amountCapital)+" a "+percentage.toLocaleString("pt-BR")+"% por "+count+
  " períodos resulta em "+fmt(amount)+". Juros: "+fmt(amount-amountCapital)+".";
}
function handle(text){
 const raw=String(text||"").trim();
 if(!raw||raw.startsWith("/"))return null;
 const normalized=raw.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const hasIntent=/\b(juros|rendimento|render|investimento|investir|capital)\b/.test(normalized);
 const type=/\bcompostos?\b/.test(normalized)?"compostos":/\bsimples\b/.test(normalized)?"simples":null;
 if(!hasIntent||!type)return null;
 const values=findValues(raw);
 if(!values)return null;
 return calculate(type,values.capital,values.rate,values.periods);
}
export const Finance={handle,calculate};
