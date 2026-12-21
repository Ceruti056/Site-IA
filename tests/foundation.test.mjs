import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("configuração estática compatível com hospedagem compartilhada", () => {
  const config = read("next.config.ts");
  assert.match(config, /output:\s*["']export["']/);
  assert.match(config, /trailingSlash:\s*true/);
  assert.match(config, /unoptimized:\s*true/);
});

test("paleta aprovada e tokens reutilizáveis", () => {
  const tokens = read("src/styles/tokens.css").toLowerCase();
  for (const [name, hex] of Object.entries({
    primary: "#6d4aff",
    secondary: "#14112b",
    accent: "#22d3ee",
    background: "#f7f6ff",
    text: "#15122b",
  })) {
    assert.ok(tokens.includes(`--color-brand-${name}: ${hex}`), name);
  }
});

test("exemplo de ambiente não contém segredos e arquivos reais são ignorados", () => {
  const example = read(".env.example");
  for (const line of example.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith("#")) continue;
    assert.match(line, /^NEXT_PUBLIC_[A-Z_]+=$/, "somente configuração pública vazia");
  }
  const ignore = read(".gitignore");
  assert.match(ignore, /^\.env\*$/m);
  assert.match(ignore, /^!\.env\.example$/m);
  assert.match(ignore, /^\/node_modules\/$/m);
  assert.match(ignore, /^\/out\/$/m);
});

test("manifesto possui versões exatas e build automatizável", () => {
  const manifest = JSON.parse(read("package.json"));
  for (const version of Object.values({
    ...manifest.dependencies, ...manifest.devDependencies,
  })) {
    assert.match(version, /^\d+\.\d+\.\d+$/);
  }
  assert.equal(manifest.scripts.build, "next build");
  assert.ok(manifest.scripts.lint);
  assert.ok(manifest.scripts.typecheck);
  assert.ok(existsSync(new URL("../package-lock.json", import.meta.url)));
});

test("build entrega HTML público estático e impede indexação prematura", () => {
  const html = read("out/index.html");
  assert.match(html, /<html[^>]*lang="pt-BR"/);
  assert.match(html, /<h1[^>]*>Inteligência artificial,/);
  assert.match(html, /aria-label="Gavenx — início"/);
  assert.match(html, /<meta[^>]*name="robots"[^>]*content="noindex, nofollow"/);
  assert.ok(existsSync(new URL("../out/404.html", import.meta.url)));
});

test("layout editorial possui landmarks, atalho de teclado e regiões de navegação", () => {
  const html = read("out/index.html");
  assert.match(html, /<header\b/);
  assert.match(html, /<nav\b[^>]*aria-label="Navegação principal"/);
  assert.match(html, /<main\b[^>]*id="conteudo-principal"/);
  assert.match(html, /<footer\b/);
  assert.match(html, /href="#conteudo-principal"[^>]*>Ir para o conteúdo/);
  assert.match(html, /<button\b[^>]*aria-expanded="false"[^>]*aria-controls="navegacao-principal"/);
});

test("links da fundação têm destinos existentes e não há simulação de cadastro", () => {
  const html = read("out/index.html");
  for (const target of ["inicio", "blog", "guias", "reviews", "comparativos", "sobre"]) {
    assert.match(html, new RegExp('id="' + target + '"'));
    assert.match(html, new RegExp('href="/?#' + target + '"'));
  }
  const anchors = [...html.matchAll(/<a\s[^>]*href="\/?#([^"]+)"/g)];
  for (const [, target] of anchors) {
    assert.ok(html.includes('id="' + target + '"'), "destino ausente: " + target);
  }
  assert.doesNotMatch(html, /<form\b|href="\/(?:login|cadastro|favoritos)\//);
});
