import fs from "node:fs";
import {
  portugueseSignals,
  repetitionMetrics,
} from "./avaliar_qualidade_conversacional.mjs";

function maxRun(value) {
  const match = String(value ?? "").match(/(.)\1{11,}/gs) || [];
  return Math.max(0, ...match.map(item => item.length));
}

export function auditResponseText(answer) {
  const text = String(answer ?? "");
  const signals = portugueseSignals(text);
  const repetition = repetitionMetrics([text]);
  const words = text.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .match(/[a-z0-9_]+/g) || [];
  const uniqueWordRatio = words.length
    ? Number((new Set(words).size / words.length).toFixed(4))
    : 0;
  const charRun = maxRun(text);
  const warnings = [...signals.warnings];

  if (charRun >= 12) warnings.push("character_run_collapse");
  if (repetition.repeated_fourgram_rate >= 0.20) {
    warnings.push("high_within_answer_fourgram_repetition");
  }
  if (words.length >= 30 && uniqueWordRatio < 0.28) {
    warnings.push("low_lexical_diversity");
  }

  return {
    answered: text.trim().length > 0,
    warnings,
    word_count: words.length,
    unique_word_ratio: uniqueWordRatio,
    repeated_fourgram_rate: repetition.repeated_fourgram_rate,
    maximum_character_run: charRun,
    passed_text_screen: text.trim().length > 0 && warnings.length === 0,
  };
}

export function auditBenchmark31(report) {
  if (!report || !Array.isArray(report.results) || report.results.length !== 31) {
    throw new TypeError("O relatório precisa conter exatamente 31 respostas.");
  }
  const cases = report.results.map(item => ({
    id: item.id,
    ...auditResponseText(item.response),
  }));
  const warnings = cases.flatMap(item =>
    item.warnings.map(warning => ({ id: item.id, warning }))
  );
  const answered = cases.filter(item => item.answered).length;
  const passed = cases.filter(item => item.passed_text_screen).length;
  const answers = report.results.map(item => item.response || "");
  const crossCaseRepetition = repetitionMetrics(answers);

  return {
    schema_version: 1,
    auditor: "BACH-PTBR-independent-text-screen-v1",
    cases_total: 31,
    cases_answered: answered,
    cases_without_text_warnings: passed,
    warning_count: warnings.length,
    warnings,
    cross_case_repetition: crossCaseRepetition,
    passed: answered === 31 && warnings.length === 0,
    limitation: "Filtro determinístico de forma, repetição e sinais de idioma; não certifica correção semântica nem substitui revisão humana.",
    cases,
  };
}

if (process.argv[1] && process.argv[1].split(/[\\/]/).pop() === "auditar_saida_31_conversacional.mjs") {
  const [reportPath, outputPath] = process.argv.slice(2);
  if (!reportPath || !outputPath) {
    throw new Error("Uso: node scripts/auditar_saida_31_conversacional.mjs <benchmark.json> <auditoria.json>");
  }
  const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
  const result = auditBenchmark31(report);
  fs.writeFileSync(outputPath, JSON.stringify(result, null, 2) + "\n");
  console.log(JSON.stringify({
    cases_total: result.cases_total,
    cases_answered: result.cases_answered,
    cases_without_text_warnings: result.cases_without_text_warnings,
    warning_count: result.warning_count,
    passed: result.passed,
    output: outputPath,
  }, null, 2));
}
