import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.BACH_TEST_URL || "http://127.0.0.1:4173/";
const url = new URL("bach_explorar.html", base).href;
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await context.route("https://api.dailymotion.com/videos?**", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ list: [
      { id: "x9minecraft1", title: "Minecraft Survival 100 Days Gameplay", description: "Gameplay de sobrevivência", allow_embed: false, thumbnail_360_url: "https://example.test/minecraft.jpg" },
      { id: "x9minecraft2", title: "Minecraft Survival dicas", description: "Construção e sobrevivência", allow_embed: false, thumbnail_360_url: "" },
      { id: "x9roblox01", title: "Roblox Obby Gameplay", description: "Jogo de plataforma", allow_embed: true, thumbnail_360_url: "" }
    ] })
  }));
  await context.route("https://sepiasearch.org/**", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [] }) }));
  await context.route("https://archive.org/**", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ response: { docs: [] } }) }));
  await context.route("https://inv.nadeko.net/**", route => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await context.route("https://invidious.nerdvpn.de/**", route => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await context.route("https://pipedapi.kavin.rocks/**", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ items: [] }) }));
  await context.route("https://r.jina.ai/**", route => route.fulfill({ status: 200, contentType: "text/plain", body: "" }));
  await context.route("https://api.codetabs.com/**", route => route.fulfill({ status: 200, contentType: "text/plain", body: "" }));
  await context.route("https://www.dailymotion.com/video/x9minecraft1", route => route.fulfill({
    status: 200, contentType: "text/html",
    body: "<!doctype html><title>Mock video source</title><main>Mock source opened</main>"
  }));

  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const response = await page.goto(url, { waitUntil: "domcontentloaded" });
  assert.ok(response?.ok(), "Explorar deve carregar sem erro HTTP");
  await page.locator("#q").fill("Minecraft survival gameplay");
  await page.locator("#form button").click();
  await page.locator("#results .card").first().waitFor({ state: "visible", timeout: 15000 });
  await page.waitForFunction(() => document.querySelectorAll("#results .card").length >= 2, { timeout: 15000 });
  const cards = page.locator("#results .card");
  assert.equal(await cards.count(), 2, "deve exibir apenas os dois candidatos relacionados");
  const titles = await cards.locator(".title").allTextContents();
  assert.ok(titles.some(t => /Minecraft Survival 100 Days Gameplay/i.test(t)));
  assert.ok(titles.some(t => /Minecraft Survival dicas/i.test(t)));
  assert.ok(!titles.some(t => /Roblox/i.test(t)), "não pode misturar resultado de outro jogo");
  assert.match(await page.locator("#status").innerText(), /após filtro de relevância/);
  assert.equal(await cards.first().locator("iframe").count(), 0, "Dailymotion não deve abrir iframe bloqueado");
  const link = cards.first().getByRole("link", { name: /Abrir na origem/ });
  assert.equal(await link.getAttribute("target"), "_blank");
  assert.equal(await link.getAttribute("rel"), "noopener noreferrer");
  const popupPromise = context.waitForEvent("page");
  await link.click();
  const popup = await popupPromise;
  await popup.waitForLoadState("domcontentloaded");
  assert.equal(new URL(popup.url()).hostname, "www.dailymotion.com");
  assert.match(await popup.title(), /Mock video source/);
  assert.deepEqual(errors, [], "Explorar não deve lançar erros JavaScript");
  console.log("PASS: busca integrada, relevância, descarte de falso positivo, fallback sem iframe e abertura do link na origem (origem simulada).");
} finally {
  await browser.close();
}
