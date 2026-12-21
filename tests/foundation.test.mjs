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
  assert.match(html, /<h1[^>]*>Gavenx<\/h1>/);
  assert.match(html, /<meta[^>]*name="robots"[^>]*content="noindex, nofollow"/);
  assert.ok(existsSync(new URL("../out/404.html", import.meta.url)));
});
