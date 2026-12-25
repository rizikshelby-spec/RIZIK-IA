import fs from "node:fs";
import crypto from "node:crypto";
const path = process.argv[2] ?? "data/quarentena/bach_ptbr_2000.jsonl";
const raw = fs.readFileSync(path, "utf8");
const rows = raw.trim().split(/\r?\n/).map((s) => JSON.parse(s));
const norm = (s) => s.normalize("NFKC").toLocaleLowerCase("pt-BR").replace(/\s+/g, " ").trim();
const countBy = (items) => {
  const counts = new Map();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
};
const q = rows.map((x) => norm(x.question));
const a = rows.map((x) => norm(x.answer));
const openings = rows.map((x) => norm(x.answer).split(/[.!?;:]/)[0].trim().split(/\s+/).slice(0, 5).join(" "));
const sentenceList = rows.flatMap((x) => (x.answer.match(/[^.!?]+[.!?]?/g) ?? []).map(norm));
const openingCounts = countBy(openings);
const sentenceCounts = countBy(sentenceList);
const dupQ = q.length - new Set(q).size;
const dupA = a.length - new Set(a).size;
const categories = rows.reduce((acc, x) => { (acc[x.category] ??= []).push(x); return acc; }, {});
const bad = rows.filter((x) => !x.id || !x.question || !x.answer || x.question.length < 12 || x.answer.length < 35 || x.answer.length > 500 || x.status !== "quarentena" || x.split !== "nao_avaliacao" || x.provenance !== "gerado_por_IA" || x.license !== "Apache-2.0");
const grammarFlags = rows.filter((x) => /\b(?:é (?:defina|observe|compare|anote|peça|explique|faça|comece|combine|procure|escolha|confira|guarde|reduza|registre|teste)|costuma ser faça)\b/i.test(x.answer)).length;
const hash = crypto.createHash("sha256").update(raw).digest("hex");
const expectedHash = "e77af6bf5dda6ade75c0a3e17bfb9d317811677fae1ee30422c0a6691da75b59";
const report = {
  count: rows.length,
  category_counts: Object.fromEntries(Object.entries(categories).map(([k, v]) => [k, v.length])),
  duplicate_questions: dupQ,
  duplicate_answers: dupA,
  unique_question_count: new Set(q).size,
  unique_answer_count: new Set(a).size,
  answer_length_min: Math.min(...rows.map((x) => x.answer.length)),
  answer_length_max: Math.max(...rows.map((x) => x.answer.length)),
  invalid_records: bad.length,
  repeated_opening_groups: openingCounts.filter(([, n]) => n > 1).length,
  max_opening_frequency: openingCounts[0]?.[1] ?? 0,
  top_openings: openingCounts.slice(0, 10),
  repeated_sentence_groups: sentenceCounts.filter(([, n]) => n > 1).length,
  max_sentence_frequency: sentenceCounts[0]?.[1] ?? 0,
  top_sentences: sentenceCounts.slice(0, 10),
  grammar_pattern_flags: grammarFlags,
  sha256: hash,
  sha256_matches_manifest: hash === expectedHash,
  quarantine_only: rows.every((x) => x.status === "quarentena"),
  evaluation_split_excluded: rows.every((x) => x.split === "nao_avaliacao")
};
console.log(JSON.stringify(report, null, 2));
if (rows.length !== 2000 || dupQ || dupA || bad.length || !report.quarantine_only || !report.evaluation_split_excluded || hash !== expectedHash) process.exit(1);
