import assert from "node:assert/strict";
import { test } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const generated = new URL("../out/", import.meta.url);
const read = (file) => readFileSync(new URL(file, generated), "utf8");

test("o artigo fictício foi exportado em HTML e tem metadados específicos e noindex", () => {
  const html = read("artigos/exemplo-de-fundacao/index.html");
  assert.match(html, /<title>Como será a leitura dos artigos no Gavenx \| Gavenx<\/title>/);
  assert.match(html, /name="description" content="Demonstração técnica fictícia/);
  assert.match(html, /name="robots" content="noindex, nofollow"/);
  assert.match(html, /property="og:type" content="article"/);
  assert.match(html, /Demonstração técnica · Não publicado/);
  assert.match(html, /<h2>Exemplo de tabela<\/h2>/);
  assert.match(html, /<table>/);
  assert.match(html, /class="article-note"/);
  assert.match(html, /<pre><code/);
  assert.match(read("index.html"), /href="\/artigos\/exemplo-de-fundacao\/"/);
});

test("nenhuma parte do rascunho é publicada nos arquivos estáticos, inclusive payloads", () => {
  assert.ok(!existsSync(new URL("artigos/rascunho-de-validacao/", generated)));
  const forbidden = ["rascunho-de-validacao", "MARCADOR_RASCUNHO_GAVENX_NAO_EXPORTAR_15", "Rascunho fictício para teste de exclusão"];
  function walk(dir) {
    for (const filename of readdirSync(dir, { withFileTypes: true })) {
      assert.ok(!filename.name.includes(forbidden[0]), filename.name);
      const file = join(dir, filename.name);
      if (filename.isDirectory()) walk(file);
      else for (const marker of forbidden) assert.ok(!readFileSync(file).includes(marker), file + ": " + marker);
    }
  }
  walk(fileURLToPath(generated));
});

test("sitemap da fundação não inclui conteúdo não indexável e robots bloqueia rastreio", () => {
  const sitemap = read("sitemap.xml");
  assert.match(sitemap, /<urlset[\s>]/);
  assert.doesNotMatch(sitemap, /<loc>|exemplo-de-fundacao|rascunho-de-validacao/);
  const robots = read("robots.txt");
  assert.match(robots, /User-Agent: \*/i);
  assert.match(robots, /Disallow: \//i);
});
