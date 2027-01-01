import { chromium, webkit } from "playwright";
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";

const root = process.cwd();
const port = Number(process.env.PORT || 4173);
const server = spawn("python", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], {
  cwd: root, stdio: "ignore"
});
const base = `http://127.0.0.1:${port}/avaliacao/runtime-core.html`;
const outDir = "avaliacao/resultados";
const failures = [];
try {
  let ready = false;
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(base); if (r.ok) { ready = true; break; } } catch {}
    await delay(500);
  }
  if (!ready) throw new Error("Servidor local não iniciou.");
  await mkdir(outDir, { recursive: true });
  for (const [name, engine] of [["webkit", webkit], ["chromium", chromium]]) {
    const browser = await engine.launch({ headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
      const pageErrors = [];
      page.on("pageerror", error => pageErrors.push(String(error)));
      await page.goto(base, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.locator("#run").click();
      await page.waitForFunction(() => {
        const s = window.__BACH_CORE_REPORT__?.status;
        return s === "completed" || s === "failed";
      }, undefined, { timeout: 240000 });
      const report = await page.evaluate(() => window.__BACH_CORE_REPORT__);
      report.browserTest = { engine: name, pageErrors };
      await writeFile(`${outDir}/runtime-core-${name}.json`, JSON.stringify(report, null, 2) + "\n");
      if (report.status !== "completed") failures.push(`${name}: ${report.error || "inferência não concluída"}`);
      if (report.results?.length !== 5) failures.push(`${name}: esperadas 5 respostas, recebidas ${report.results?.length ?? 0}`);
      if (pageErrors.length) failures.push(`${name}: erros de página: ${pageErrors.join("; ")}`);
      if (!/^[a-f0-9]{64}$/.test(report.model?.onnxSha256 || "")) failures.push(`${name}: SHA-256 ONNX ausente`);
      process.stdout.write(JSON.stringify({
        engine: name, status: report.status, cases: report.results?.length,
        onnxSha256: report.model?.onnxSha256,
        responses: report.results?.map(x => ({ id: x.id, response: x.response, metrics: x.metrics, qualitySignals: x.qualitySignals }))
      }) + "\n");
    } finally {
      await browser.close();
    }
  }
} finally {
  server.kill("SIGTERM");
}
if (failures.length) {
  process.stderr.write(failures.join("\n") + "\n");
  process.exitCode = 1;
}
