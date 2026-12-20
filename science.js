/* BACH AI — calculadora física local; sem API e sem provedor externo. */
function fmt(value){
 return Number(value.toPrecision(8)).toLocaleString("pt-BR",{maximumFractionDigits:6});
}
function parseBrazilNumber(value){
 const raw=String(value||"").replace(/[^\d,.-]/g,"");
 return Number(raw.includes(",")?raw.replace(/\./g,"").replace(",","."):raw);
}
function calculate(kind,a,b){
 const operation=String(kind||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\s+/g,"-");
 const left=Number(a),right=Number(b);
 if(!["velocidade","forca","densidade","energia-cinetica"].includes(operation))return null;
 if(!(left>=0)||!(right>0))return "Use valores não negativos e divisor maior que zero.";
 if(operation==="velocidade")return "Velocidade média = distância ÷ tempo\n"+fmt(left)+" ÷ "+fmt(right)+" = "+fmt(left/right)+" unidades de distância por unidade de tempo.";
 if(operation==="forca")return "Segunda lei de Newton: F = m × a\n"+fmt(left)+" × "+fmt(right)+" = "+fmt(left*right)+" N (se a massa estiver em kg e a aceleração em m/s²).";
 if(operation==="densidade")return "Densidade = massa ÷ volume\n"+fmt(left)+" ÷ "+fmt(right)+" = "+fmt(left/right)+" unidades de massa por unidade de volume.";
 return "Energia cinética = ½ × massa × velocidade²\n½ × "+fmt(left)+" × "+fmt(right)+"² = "+fmt(0.5*left*right*right)+" J (se kg e m/s).";
}
function handle(text){
 const raw=String(text||"").trim();
 if(!raw||raw.startsWith("/"))return null;
 const normalized=raw.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 let kind=null;
 if(/\benergia cinetica\b/.test(normalized))kind="energia-cinetica";
 else if(/\bvelocidade\b/.test(normalized))kind="velocidade";
 else if(/\bdensidade\b/.test(normalized))kind="densidade";
 else if(/\bforca\b/.test(normalized))kind="forca";
 if(!kind)return null;
 const values=raw.match(/(?:\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)/g)||[];
 if(values.length!==2)return null;
 return calculate(kind,parseBrazilNumber(values[0]),parseBrazilNumber(values[1]));
}
export const Science={handle,calculate};
