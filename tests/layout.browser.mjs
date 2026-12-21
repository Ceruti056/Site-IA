import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";

// Validação manual da etapa 1.4; instalação de Playwright no projeto e CI ficam para 1.6.
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const base = process.env.GAVENX_PREVIEW_URL ?? "http://127.0.0.1:8097/";
const executablePath = process.env.GAVENX_CHROMIUM_PATH;
const screenshotDir = process.env.GAVENX_SCREENSHOTS;
const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : {}),
});
if (screenshotDir) mkdirSync(screenshotDir, { recursive: true });

async function waitForHash(page, hash) {
  await page.waitForFunction((value) => window.location.hash === value, hash);
  const target = page.locator(hash);
  await target.waitFor({ state: "visible" });
  await page.waitForFunction((selector) => {
    const rect = document.querySelector(selector)?.getBoundingClientRect();
    return !!rect && rect.bottom > 0 && rect.top < window.innerHeight;
  }, hash, { timeout: 3000 });
}

try {
  console.log("Chromium " + browser.version());
  for (const width of [360, 390, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    const failures = [];
    page.on("pageerror", (error) => failures.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") failures.push(message.text()); });
    page.on("requestfailed", (request) => failures.push(request.url() + " " + request.failure()?.errorText));
    page.on("request", (request) => { if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== new URL(base).origin) failures.push("requisição externa: " + request.url()); });
    page.on("response", (response) => { if (response.status() >= 400) failures.push(response.status() + " " + response.url()); });
    const response = await page.goto(base, { waitUntil: "networkidle" });
    assert.equal(response.status(), 200);
    assert.equal(await page.locator("html").getAttribute("lang"), "pt-BR");
    assert.equal(await page.locator("meta[name=robots]").getAttribute("content"), "noindex, nofollow");
    assert.equal(await page.getByRole("heading", { level: 1 }).count(), 1);
    assert.equal(await page.locator("main").count(), 1);
    assert.equal(await page.locator("header").count(), 1);
    assert.equal(await page.locator("footer").count(), 1);
    const metrics = await page.evaluate(() => {
      function luminance(rgb) {
        const c = rgb.match(/[\d.]+/g).slice(0, 3).map((v) => {
          const n = Number(v) / 255;
          return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4;
        });
        return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
      }
      const contrast = [
        ["body", "body"], [".hero h1", ".hero"], [".hero h1 span", ".hero"],
        [".hero-description", ".hero"], [".hero-kicker", ".hero"], [".hero-aside p", ".hero"],
        [".primary-action", ".primary-action"], [".section-heading p", "body"],
        [".format-card p", ".format-card"], [".about-inner p", ".about-section"],
        [".footer-bottom a", ".site-footer"], [".brand-name > span", ".site-header"],
      ].map(([selector, background]) => {
        const a = luminance(getComputedStyle(document.querySelector(selector)).color);
        const b = luminance(getComputedStyle(document.querySelector(background)).backgroundColor);
        return { selector, ratio: (Math.max(a,b)+.05)/(Math.min(a,b)+.05) };
      });
      return {
        screen: window.innerWidth,
        scroll: document.documentElement.scrollWidth,
        font: parseFloat(getComputedStyle(document.body).fontSize),
        contrast,
        links: [...document.querySelectorAll("a[href]")].map((a) => {
          const url = new URL(a.href);
          return url.origin === location.origin && ((url.pathname === "/" && !!document.getElementById(url.hash.slice(1))) || (url.pathname === "/artigos/exemplo-de-fundacao/" && !url.hash));
        }),
      };
    });
    assert.ok(metrics.scroll <= width, "sem overflow horizontal");
    assert.ok(metrics.font >= 16, "corpo >= 16px");
    assert.ok(metrics.links.every(Boolean), "todos os links têm destino local");
    for (const { selector, ratio } of metrics.contrast) assert.ok(ratio >= 4.5, selector + ": " + ratio);

    if (screenshotDir) await page.screenshot({ path: join(screenshotDir, width + "-home.png"), fullPage: true });
    const stress = await page.locator(".format-card p").first().evaluate((node) => {
      const original = node.textContent;
      node.textContent = "Exemplo de texto longo " + "palavra-sem-quebra".repeat(20);
      const fits = document.documentElement.scrollWidth <= window.innerWidth && node.scrollWidth <= node.clientWidth;
      node.textContent = original;
      return fits;
    });
    assert.ok(stress, "texto longo não causa overflow");
    await page.keyboard.press("Tab");
    assert.equal(await page.locator(":focus").innerText(), "Ir para o conteúdo");
    const focusOutline = await page.locator(":focus").evaluate((node) => getComputedStyle(node).outlineStyle);
    assert.notEqual(focusOutline, "none");
    await page.keyboard.press("Enter");
    await waitForHash(page, "#conteudo-principal");
    assert.equal(await page.locator(":focus").getAttribute("id"), "conteudo-principal");

    await page.goto(base, { waitUntil: "networkidle" });
    const nav = page.getByRole("navigation", { name: "Navegação principal" });
    const menu = page.getByRole("button", { name: "Menu", exact: true });
    if (width < 992) {
      assert.ok(!(await nav.isVisible()), "menu inicialmente fechado");
      assert.ok(await menu.isVisible());
      assert.ok((await menu.boundingBox()).height >= 44);
      await menu.focus();
      await page.keyboard.press("Enter");
      await nav.waitFor({ state: "visible" });
      assert.equal(await page.getByRole("button", { name: "Fechar" }).getAttribute("aria-expanded"), "true");
      if (screenshotDir) await page.screenshot({ path: join(screenshotDir, width + "-menu.png"), fullPage: false });
      await page.keyboard.press("Tab");
      assert.equal(await page.locator(":focus").innerText(), "Início");
      await page.keyboard.press("Escape");
      await nav.waitFor({ state: "hidden" });
      assert.equal(await page.locator(":focus").innerText(), "Menu");
      assert.equal(await menu.getAttribute("aria-expanded"), "false");
      for (const label of ["Guias", "Reviews", "Comparativos", "Sobre", "Blog", "Início"]) {
        await menu.click();
        const link = nav.getByRole("link", { name: label, exact: true });
        const href = await link.getAttribute("href");
        assert.ok((await link.boundingBox()).height >= 44);
        await link.click();
        await waitForHash(page, href.slice(href.indexOf("#")));
        await nav.waitFor({ state: "hidden" });
      }
    } else {
      assert.ok(await nav.isVisible());
      assert.ok(!(await menu.isVisible()));
      for (const label of ["Guias", "Reviews", "Comparativos", "Sobre", "Blog", "Início"]) {
        const link = nav.getByRole("link", { name: label, exact: true });
        const href = await link.getAttribute("href");
        await link.click();
        await waitForHash(page, href.slice(href.indexOf("#")));
      }
    }
    await page.getByRole("link", { name: "Explorar o Gavenx" }).click();
    await waitForHash(page, "#blog");
    await page.getByRole("link", { name: "Voltar ao início" }).click();
    await waitForHash(page, "#inicio");
    await page.goto(base + "404.html", { waitUntil: "networkidle" });
    assert.ok(await page.locator("main").isVisible());
    await page.locator("header").getByRole("link", { name: "Gavenx — início" }).click();
    await waitForHash(page, "#inicio");
    assert.deepEqual(failures, [], "sem erros de console, página ou rede");
    console.log(width + "px: navegação, teclado, menu, âncoras, retorno de 404, contraste mínimo " +
      Math.min(...metrics.contrast.map(({ ratio }) => ratio)).toFixed(2) + ":1 e sem overflow; OK");
    await page.close();
  }
} finally {
  await browser.close();
}
