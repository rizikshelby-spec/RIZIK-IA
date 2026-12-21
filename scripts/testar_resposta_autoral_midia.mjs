import assert from "node:assert/strict";
import { BACHCatalogos } from "../pesquisador_catalogos.js";

const cases = [
  {
    kind: "mangá",
    question: "Mangá One Piece é bom?",
    result: {
      texto: "📚 **One Piece**\n\n**Sinopse:** A história acompanha Luffy em busca do tesouro lendário.\n\n**Capítulos:** 1100\n**Nota média no AniList:** 90/100 (nota do catálogo).",
      origem: "ficha consultada no AniList",
      fontes: [{ titulo: "AniList — One Piece", url: "https://anilist.co/manga/13" }]
    },
    checks: [/Pesquisei \*\*One Piece\*\*/, /Luffy/, /Capítulos: 1100/, /Nota média no AniList/, /indicador limitado/]
  },
  {
    kind: "série",
    question: "Série Dark é boa?",
    result: {
      texto: "📺 **Dark**\n\n**Sinopse:** Quatro famílias procuram respostas após o desaparecimento de uma criança.\n\n**Estreia:** 2017\n**Temporadas catalogadas:** 3\n**Nota média TVmaze:** 8.7/10.",
      origem: "ficha consultada no TVmaze",
      fontes: [{ titulo: "TVmaze — Dark", url: "https://www.tvmaze.com/shows/42/dark" }]
    },
    checks: [/Pesquisei \*\*Dark\*\*/, /Quatro famílias/, /Temporadas catalogadas: 3/, /Nota média TVmaze/]
  },
  {
    kind: "livro",
    question: "Livro O Hobbit é bom?",
    result: {
      texto: "📚 **The Hobbit**\n\n**Autor(es):** J. R. R. Tolkien\n**Primeira publicação catalogada:** 1937\n**Edições catalogadas:** 400",
      origem: "ficha consultada no Open Library",
      fontes: [{ titulo: "Open Library — The Hobbit", url: "https://openlibrary.org/works/OL82563W" }]
    },
    checks: [/Pesquisei \*\*The Hobbit\*\*/, /J\. R\. R\. Tolkien/, /1937/, /não trouxe uma avaliação verificável/]
  },
  {
    kind: "música",
    question: "Música Bohemian Rhapsody é boa?",
    result: {
      texto: "🎵 **Bohemian Rhapsody**\n\n**Artista:** Queen\n**Álbum:** A Night at the Opera\n**Gênero:** Rock\n**Ano informado no catálogo:** 1975",
      origem: "ficha consultada no catálogo Apple",
      fontes: [{ titulo: "Apple Music / iTunes — Bohemian Rhapsody", url: "https://music.apple.com/br/song/example" }]
    },
    checks: [/Pesquisei \*\*Bohemian Rhapsody\*\*/, /Queen/, /A Night at the Opera/, /1975/, /não trouxe uma avaliação verificável/]
  },
  {
    kind: "jogo",
    question: "Jogo Minecraft vale a pena?",
    result: {
      texto: "🎮 **Minecraft**\n\n**Sobre o jogo:** Minecraft é um jogo eletrônico sandbox desenvolvido pela Mojang Studios, no qual os jogadores exploram mundos e constroem estruturas.",
      origem: "ficha de jogo baseada em página de referência",
      fontes: [{ titulo: "Wikipédia — Minecraft", url: "https://pt.wikipedia.org/wiki/Minecraft" }]
    },
    checks: [/Pesquisei \*\*Minecraft\*\*/, /jogo eletrônico sandbox/, /não trouxe uma avaliação verificável/]
  },
  {
    kind: "filme",
    question: "Filme Prometheus é bom?",
    result: {
      texto: "🎬 **Prometheus**\n\n**Sinopse e contexto:** Uma equipe viaja ao espaço para investigar a origem da humanidade.",
      origem: "ficha de filme e síntese baseada na sinopse consultada",
      fontes: [{ titulo: "Wikipédia — Prometheus", url: "https://pt.wikipedia.org/wiki/Prometheus_(filme)" }]
    },
    checks: [/Pesquisei \*\*Prometheus\*\*/, /investigar a origem da humanidade/, /não trouxe uma avaliação verificável/]
  }
];

for (const item of cases) {
  const answer = BACHCatalogos.comporRespostaMidia(item.question, item.result);
  assert.ok(answer, item.kind + ": a BACH deve compor uma resposta");
  for (const pattern of item.checks) {
    assert.match(answer, pattern, item.kind + ": evidência não incorporada: " + pattern);
  }
  assert.doesNotMatch(answer, /\*\*Sinopse:\*\*|\*\*Autor\(es\):\*\*/, item.kind + ": não deve apenas despejar a ficha crua");
  const plainResult = { ...item.result, texto: item.result.texto.replace(/\*\*(.*?)\*\*/g, "$1") };
  const plainAnswer = BACHCatalogos.comporRespostaMidia(item.question, plainResult);
  assert.ok(plainAnswer, item.kind + ": deve aceitar o texto simples retornado pela interface");
  for (const pattern of item.checks) {
    assert.match(plainAnswer, pattern, item.kind + ": evidência ausente no texto simples: " + pattern);
  }
}
assert.equal(BACHCatalogos.comporRespostaMidia("pergunta sem resultado", { texto: "" }), "");
console.log("Composição autoral determinística aprovada: filme, mangá, série, livro, música e jogo.");
