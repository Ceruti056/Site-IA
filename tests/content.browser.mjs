import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";
import { chromium } from "@playwright/test";


export async function validateContent(page, width, base, screenshots) {
  const errors = [];
  page.on("pageerror",(error)=>errors.push(error.message));
  page.on("console",(message)=>{if(message.type()==="error")errors.push(message.text());});
  page.on("requestfailed",(request)=>errors.push(request.url()+": "+request.failure()?.errorText));
  page.on("request",(request)=>{if(/^https?:/.test(request.url()) && new URL(request.url()).origin!==new URL(base).origin)errors.push("requisição externa: "+request.url());});
  page.on("response",(response)=>{if(response.status()>=400)errors.push(response.status()+" "+response.url());});
  assert.equal((await page.goto(base,{waitUntil:"networkidle"})).status(),200);
  const demoLink = page.getByRole("link",{name:"Ver demonstração técnica de artigo"});
  await demoLink.click();
  await page.waitForURL("**/artigos/exemplo-de-fundacao/");
  const title = "Como será a leitura dos artigos no Gavenx";
  await page.getByRole("heading",{name:title,level:1}).waitFor();
  assert.equal(await page.title(),title+" | Gavenx");
  assert.equal(await page.locator("meta[name=robots]").getAttribute("content"),"noindex, nofollow");
  assert.equal(await page.getByRole("heading",{level:1}).count(),1);
  assert.ok(await page.getByText("Demonstração técnica · Não publicado").isVisible());
  assert.ok(await page.locator(".article-note").isVisible());
  assert.equal(await page.getByRole("table").count(),1);
  const region = page.getByRole("region",{name:"Tabela de conteúdo"});
  assert.equal(await region.getAttribute("tabindex"),"0");
  const metrics = await page.evaluate(() => {
    const table = document.querySelector(".article-table");
    const prose = document.querySelector(".article-prose");
    function lum(rgb) {
      const c = rgb.match(/[\d.]+/g).slice(0,3).map(v=>{const n=Number(v)/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;});
      return .2126*c[0]+.7152*c[1]+.0722*c[2];
    }
    const contrast = [
      [".article-prose",".article-document"],[".article-lede",".article-document"],
      [".article-preview",".article-preview"],[".article-meta dd",".article-document"],
      [".article-note",".article-note"],[".article-prose a",".article-document"],
      [".article-prose pre",".article-prose pre"],[".article-prose th",".article-prose th"],
      [".article-back","body"],
    ].map(([a,b])=>{const f=lum(getComputedStyle(document.querySelector(a)).color),g=lum(getComputedStyle(document.querySelector(b)).backgroundColor);return (Math.max(f,g)+.05)/(Math.min(f,g)+.05);});
    return {scroll:document.documentElement.scrollWidth,font:parseFloat(getComputedStyle(prose).fontSize),tableScroll:table.scrollWidth,tableClient:table.clientWidth,contrast};
  });
  assert.ok(metrics.scroll<=width,"sem overflow da página");
  assert.ok(metrics.font>=16,"texto >= 16px");
  assert.ok(metrics.contrast.every(ratio=>ratio>=4.5),"contraste mínimo AA para pares testados");
  await page.evaluate(()=>window.scrollTo(0,0));
  if(screenshots)await page.screenshot({path:join(screenshots,width+"-article.png"),fullPage:true});
  if (width<768) {
    assert.ok(metrics.tableScroll>metrics.tableClient,"rolagem contida na tabela");
    assert.ok(await page.getByText("Deslize a tabela para ver todas as colunas.").isVisible());
    await region.focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(()=>document.querySelector(".article-table").scrollLeft>0);
    assert.equal(await page.locator(":focus").getAttribute("role"),"region");
    await region.evaluate(node=>node.scrollLeft=0);
  }
  assert.equal((await page.reload({waitUntil:"networkidle"})).status(),200);
  await page.getByRole("link",{name:"Voltar ao conteúdo",exact:true}).click();
  await page.waitForURL("**/#blog");
  await page.getByRole("heading",{name:"Encontre o conteúdo certo para você"}).waitFor();
  const draft = await page.request.get(new URL("artigos/rascunho-de-validacao/",base).href);
  assert.equal(draft.status(),404);
  const missing = await page.request.get(new URL("artigos/inexistente/",base).href);
  assert.equal(missing.status(),404);
  const sitemap = await page.request.get(new URL("sitemap.xml",base).href);
  assert.equal(sitemap.status(),200);
  assert.doesNotMatch(await sitemap.text(), /<loc>|rascunho-de-validacao|exemplo-de-fundacao/);
  assert.deepEqual(errors,[]);
  console.log(width+"px: HTML, navegação, tabela, noindex, recarga, 404 e contraste "+Math.min(...metrics.contrast).toFixed(2)+":1; OK");
}

// Mantém o roteiro manual anterior para diagnóstico com servidor estático local.
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const base = process.env.GAVENX_PREVIEW_URL ?? "http://127.0.0.1:8097/";
  const executablePath = process.env.GAVENX_CHROMIUM_PATH;
  const screenshots = process.env.GAVENX_SCREENSHOTS;
  if (screenshots) mkdirSync(screenshots, { recursive: true });
  const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
  try {
    for (const width of [360, 390, 768, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
      await validateContent(page, width, base, screenshots);
      await page.close();
    }
  } finally { await browser.close(); }
}
