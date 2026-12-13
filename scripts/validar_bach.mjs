import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const IGNORAR = new Set([".git", "node_modules", ".next", "dist", "build"]);
const erros = [];
const avisos = [];
let arquivosJS = 0, arquivosJSON = 0, scriptsHTML = 0, importsLocais = 0;
const arquivosPorVersaoCache = new Map();

function registrarVersoesCache(codigo, arquivo) {
  const regex = /(["'])((?:\.{1,2}\/)[^"'\r\n]*?\.(?:js|mjs)\?v=(\d+))\1/g;
  for (const match of codigo.matchAll(regex)) {
    if (!arquivosPorVersaoCache.has(match[3])) arquivosPorVersaoCache.set(match[3], new Set());
    arquivosPorVersaoCache.get(match[3]).add(arquivo);
  }
}

function listar(dir) {
  const saida = [];
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORAR.has(item.name)) continue;
    const absoluto = path.join(dir, item.name);
    if (item.isDirectory()) saida.push(...listar(absoluto));
    else saida.push(absoluto);
  }
  return saida;
}

function checarSintaxe(codigo, rotulo) {
  const r = spawnSync(process.execPath, ["--input-type=module", "--check"], {
    input: codigo, encoding: "utf8", cwd: ROOT
  });
  if (r.error) erros.push(rotulo + ": não foi possível iniciar Node: " + r.error.message);
  else if (r.status !== 0) erros.push(rotulo + ": " + String(r.stderr || r.stdout).trim().slice(0, 900));
}

function checarImports(codigo, arquivo) {
  const regex = /\bfrom\s*["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']\s*\)|\bimport\s*["']([^"']+)["']/g;
  for (const m of codigo.matchAll(regex)) {
    const spec = m[1] || m[2] || m[3];
    if (!spec || !(spec.startsWith("./") || spec.startsWith("../"))) continue;
    const semQuery = spec.split(/[?#]/, 1)[0];
    const destino = path.resolve(path.dirname(arquivo), semQuery);
    importsLocais++;
    if (!destino.startsWith(ROOT + path.sep) && destino !== ROOT) {
      erros.push(arquivo + ": import sai da pasta do projeto: " + spec);
    } else if (!fs.existsSync(destino) || !fs.statSync(destino).isFile()) {
      erros.push(arquivo + ": import local não encontrado: " + spec);
    }
  }
}

const todos = listar(ROOT);
for (const arquivo of todos) {
  const relativo = path.relative(ROOT, arquivo);
  if (/\.(?:js|mjs|cjs)$/.test(arquivo)) {
    arquivosJS++;
    const codigo = fs.readFileSync(arquivo, "utf8");
    registrarVersoesCache(codigo, relativo);
    checarSintaxe(codigo, relativo);
    checarImports(codigo, arquivo);
  } else if (/\.json$/i.test(arquivo)) {
    arquivosJSON++;
    try { JSON.parse(fs.readFileSync(arquivo, "utf8")); }
    catch (e) { erros.push(relativo + ": JSON inválido: " + e.message); }
  } else if (/\.html?$/i.test(arquivo)) {
    const html = fs.readFileSync(arquivo, "utf8");
    registrarVersoesCache(html, relativo);
    const tags = /^\s*<script\b([^>]*)>([\s\S]*?)^\s*<\/script\s*>/gim;
    for (const m of html.matchAll(tags)) {
      if (/\bsrc\s*=/.test(m[1])) continue;
      const tipo = (m[1].match(/\btype\s*=\s*["']([^"']+)["']/i) || [])[1] || "text/javascript";
      if (!/^(?:module|text\/javascript|application\/javascript)$/i.test(tipo)) continue;
      scriptsHTML++;
      const rotulo = relativo + " (script inline " + scriptsHTML + ")";
      checarSintaxe(m[2], rotulo);
      checarImports(m[2], arquivo);
    }
  }
}

if (arquivosPorVersaoCache.size > 1) {
  const detalhe = [...arquivosPorVersaoCache.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([versao, arquivos]) => "v" + versao + ": " + [...arquivos].sort().join(", "))
    .join("; ");
  erros.push("Versões de cache ESM divergentes: " + detalhe + ". Use uma única versão para módulos locais.");
} else if (arquivosPorVersaoCache.size === 1) {
  console.log("Cache ESM local padronizado: v" + [...arquivosPorVersaoCache.keys()][0]);
} else {
  avisos.push("Nenhuma versão explícita ?v= encontrada em imports locais; verifique a estratégia de cache.");
}

for (const essencial of ["index.html", "registry.js", "brain.js", "mente.js", "llm.js", "programacao_termux.js", "interpretador_natural.js"]) {
  if (!fs.existsSync(path.join(ROOT, essencial))) erros.push("Arquivo essencial ausente: " + essencial);
}

console.log("BACH AI — validação estática");
console.log("JavaScript: " + arquivosJS + " | JSON: " + arquivosJSON + " | scripts HTML: " + scriptsHTML + " | imports locais: " + importsLocais);
if (avisos.length) for (const a of avisos) console.warn("AVISO: " + a);
if (erros.length) {
  console.error("\nFALHAS (" + erros.length + "):");
  for (const e of erros) console.error(" - " + e);
  process.exitCode = 1;
} else {
  console.log("OK: sintaxe, JSON, arquivos essenciais e imports locais verificados.");
}
