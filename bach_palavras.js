// BACH — palavras PT: dicionário de títulos/aliases leve e shardado.
// Sem modelo externo, sem dependência. Roda no navegador e no Node.
// Só carrega o shard da consulta (2 primeiros caracteres normalizados):
// mediana de 85 bytes, maior shard 262 KB (104 KB gzip). Ver manifest.json.
//
// Uso (navegador):
//   import { Buscador, loaderFetch } from './bach_palavras.js';
//   const b = new Buscador(loaderFetch('shards/'));
//   await b.buscar('fotossintese');   // {titulo:'Fotossíntese', via:'exato',...}
//   await b.buscar('fotossintse');    // typo leve -> via:'typo', distancia:1
//   await b.buscar('palavra-inventada-xyz'); // null (abstenção honesta)
//   await b.sugerir('fotoss', 5);     // prefixo -> ['Fotossíntese', ...]
// Uso (Node): new Buscador(await loaderNode('./shards'))

export function norm(s) {
  // Espelha o norm() do gerar_shards.py: NFKD, minúscula, remove marcas
  // combinantes (\p{M}, não só acentos latinos) e colapsa espaços.
  // \ufeff fica de fora da classe de espaços de propósito: o Python não
  // o trata como espaço e 3 títulos da fonte o contêm.
  return String(s).normalize('NFKD').toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/[\t\n\v\f\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+/g, ' ')
    .replace(/^ | $/g, '');
}

export function shardId(chaveNorm) {
  const base = (chaveNorm.slice(0, 2) + '__').slice(0, 2);
  return [...base].map(c =>
    (/[a-z0-9]/.test(c) ? c : '_' + c.codePointAt(0).toString(16))).join('');
}

function decodificar(obj) {
  const titulos = [];
  if (obj && obj.t) {
    let prev = '';
    for (const linha of obj.t.split('\n')) {
      const i = linha.indexOf(':');
      const atual = prev.slice(0, Number(linha.slice(0, i))) + linha.slice(i + 1);
      titulos.push(atual);
      prev = atual;
    }
  }
  const chaves = titulos.map(norm); // já ordenadas por norm(título)
  const aliases = new Map();
  if (obj && obj.a) {
    for (const [alias, v] of Object.entries(obj.a)) {
      aliases.set(alias, typeof v === 'number' ? titulos[v] : v);
    }
  }
  return { titulos, chaves, aliases };
}

// Distância de edição com transposição, limitada a `max` (banda estreita).
// Devolve max+1 assim que estoura o limite.
export function distancia(a, b, max) {
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > max) return max + 1;
  let ant2 = null, ant = Array.from({ length: lb + 1 }, (_, j) => j);
  for (let i = 1; i <= la; i++) {
    const atual = [i];
    let menor = i;
    const j0 = Math.max(1, i - max), j1 = Math.min(lb, i + max);
    for (let j = 1; j < j0; j++) atual[j] = max + 1;
    for (let j = j0; j <= j1; j++) {
      let custo = ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);
      custo = Math.min(custo, ant[j] + 1, atual[j - 1] + 1);
      if (ant2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        custo = Math.min(custo, ant2[j - 2] + 1); // transposição
      }
      atual[j] = custo;
      if (custo < menor) menor = custo;
    }
    for (let j = j1 + 1; j <= lb; j++) atual[j] = max + 1;
    if (menor > max) return max + 1;
    ant2 = ant; ant = atual;
  }
  return ant[lb];
}

function limiteInferior(chaves, alvo) {
  let lo = 0, hi = chaves.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (chaves[mid] < alvo) lo = mid + 1; else hi = mid;
  }
  return lo;
}

export class Buscador {
  // loader: async (nomeArquivo) => objeto JSON do shard, ou null se não existe
  constructor(loader) {
    this.loader = loader;
    this.cache = new Map();
    this.bytesCarregados = 0; // preenchido se o loader devolver {dados, bytes}
  }

  async shard(chaveNorm) {
    const id = shardId(chaveNorm);
    if (!this.cache.has(id)) {
      const r = await this.loader('shard-' + id + '.json');
      let dados = r;
      if (r && typeof r === 'object' && 'dados' in r) {
        dados = r.dados;
        this.bytesCarregados += r.bytes || 0;
      }
      this.cache.set(id, dados ? decodificar(dados) : null);
    }
    return this.cache.get(id);
  }

  async exato(chaveNorm) {
    const sh = await this.shard(chaveNorm);
    if (!sh) return null;
    const i = limiteInferior(sh.chaves, chaveNorm);
    if (sh.chaves[i] === chaveNorm) return { titulo: sh.titulos[i], via: 'exato' };
    const titulo = sh.aliases.get(chaveNorm);
    if (titulo !== undefined) return { titulo, via: 'alias' };
    return null;
  }

  // Busca completa: exato sem acento -> hífen/espaço -> typo leve.
  // Devolve null quando nada está perto o bastante (abstenção).
  async buscar(termo) {
    const q = norm(termo);
    if (!q) return null;
    const variantes = [q, q.replace(/-/g, ' '), q.replace(/ /g, '-')];
    for (const v of new Set(variantes)) {
      const r = await this.exato(v);
      if (r) return { ...r, consulta: q, distancia: 0, alternativas: [] };
    }
    return this.typo(q);
  }

  async typo(q) {
    // Regra fixa, definida antes da bateria: até 1 edição em palavra
    // curta, até 2 a partir de 8 caracteres.
    const max = q.length >= 8 ? 2 : 1;
    if (q.length < 3) return null;
    const candidatos = [];
    const vistos = new Set();
    const varrer = async (chaveRota) => {
      const sh = await this.shard(chaveRota);
      if (!sh) return;
      const avaliar = (chave, titulo) => {
        if (vistos.has(titulo)) return;
        const d = distancia(q, chave, max);
        if (d <= max) { vistos.add(titulo); candidatos.push({ titulo, distancia: d }); }
      };
      for (let i = 0; i < sh.chaves.length; i++) avaliar(sh.chaves[i], sh.titulos[i]);
      for (const [alias, titulo] of sh.aliases) avaliar(alias, titulo);
    };
    await varrer(q);
    // Transposição dos 2 primeiros caracteres cai em outro shard: varre também.
    if (q.length >= 2 && q[0] !== q[1]) await varrer(q[1] + q[0] + q.slice(2));
    if (!candidatos.length) return null;
    candidatos.sort((x, y) => x.distancia - y.distancia ||
      Math.abs(x.titulo.length - q.length) - Math.abs(y.titulo.length - q.length) ||
      (x.titulo < y.titulo ? -1 : 1));
    const melhor = candidatos[0];
    return {
      titulo: melhor.titulo, via: 'typo', consulta: q,
      distancia: melhor.distancia,
      ambiguo: candidatos.length > 1 && candidatos[1].distancia === melhor.distancia,
      alternativas: candidatos.slice(1, 6).map(c => c.titulo),
    };
  }

  async sugerir(prefixo, limite = 10) {
    const q = norm(prefixo);
    if (q.length < 2) return [];
    const sh = await this.shard(q);
    if (!sh) return [];
    const saida = [];
    let i = limiteInferior(sh.chaves, q);
    while (i < sh.chaves.length && sh.chaves[i].startsWith(q) && saida.length < limite) {
      saida.push(sh.titulos[i++]);
    }
    return saida;
  }
}

export function loaderFetch(base) {
  return async (nome) => {
    const r = await fetch(base + nome);
    if (!r.ok) return null;
    const texto = await r.text();
    return { dados: JSON.parse(texto), bytes: new Blob([texto]).size };
  };
}

export async function loaderNode(dir) {
  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  return async (nome) => {
    try {
      const buf = await fs.readFile(path.join(dir, nome));
      return { dados: JSON.parse(buf.toString('utf8')), bytes: buf.length };
    } catch (e) {
      if (e.code === 'ENOENT') return null;
      throw e;
    }
  };
}
