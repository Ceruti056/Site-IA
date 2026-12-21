import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  parseArticle,
  readArticles,
  exportableArticles,
  indexableArticles,
  renderArticleBody,
} from "../../src/lib/content/articles.ts";

const metadata = {
  id: "123e4567-e89b-42d3-a456-426614174000",
  locale: "pt-BR",
  slug: "exemplo-de-fundacao",
  title: "Artigo de teste",
  description: "Exemplo técnico fictício.",
  author: "Equipe fictícia",
  reviewer: null,
  category: "fundacao",
  type: "guia",
  status: "exemplo",
  publishedAt: null,
  updatedAt: "2026-12-21",
  sources: [],
};
const fixture = (overrides = {}, body = "## Texto\n\nExemplo.", extension = "mdx") => {
  const props = { ...metadata, ...overrides };
  return {
    filename: props.slug + "." + extension,
    source: "---\n" + Object.entries(props).map(([k,v]) => k + ": " + JSON.stringify(v)).join("\n") + "\n---\n\n" + body,
  };
};
const parse = (overrides, body, ext) => {
  const {filename, source} = fixture(overrides, body, ext);
  return parseArticle(source, filename);
};

test("metadados válidos e ID estável independente do slug", () => {
  const sample = parse();
  assert.equal(sample.metadata.id, metadata.id);
  assert.equal(sample.metadata.status, "exemplo");
  const draft = parse({slug: "novo-slug", status: "rascunho"});
  assert.equal(draft.metadata.id, sample.metadata.id);
});

test("rejeita metadados inválidos, datas inexistentes, campos inesperados e slug inseguro", () => {
  for (const overrides of [
    {id: "123"}, {slug: "../segredo"}, {title:""}, {updatedAt:"2026-02-30"},
    {status:"desconhecido"}, {locale:"en-US"}, {qualquerCampo:"não"},
    {publishedAt:"2026-12-22"}, {status:"publicado"}, {sources:[{title:"Fonte",url:"javascript:alert(1)"}]},
  ]) assert.throws(() => parse(overrides));
  const file = fixture();
  assert.throws(() => parseArticle(file.source, "outro-slug.mdx"));
});

test("catálogo rejeita UUIDs e slugs duplicados", () => {
  const dir = mkdtempSync(join(tmpdir(), "gavenx-content-"));
  try {
    const a = fixture();
    const b = fixture({slug:"outro",status:"rascunho"});
    writeFileSync(join(dir,a.filename),a.source);
    writeFileSync(join(dir,b.filename),b.source);
    assert.throws(() => readArticles(dir), /ID duplicado/);
    rmSync(join(dir,b.filename));
    writeFileSync(join(dir,"exemplo-de-fundacao.md"),a.source);
    assert.throws(() => readArticles(dir), /Slug duplicado/);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});

test("rascunhos não são exportados nem indexados; nenhuma indexação na fundação", () => {
  const sample = parse();
  const draft = parse({slug:"rascunho",status:"rascunho"});
  const published = parse({slug:"validado",id:"223e4567-e89b-42d3-a456-426614174000",status:"publicado",reviewer:"Revisor fictício",publishedAt:"2026-12-20",sources:[{title:"Referência fictícia",url:"https://example.org/"}]});
  assert.deepEqual(exportableArticles([sample,draft,published]).map(a=>a.metadata.slug), ["exemplo-de-fundacao","validado"]);
  assert.deepEqual(indexableArticles([sample,draft,published]), []);
});

test("renderiza Markdown e MDX restrito, tabela, código escapado e nota", async () => {
  const md = await renderArticleBody("## Título\n\n**negrito**\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n```text\n<script>alert(1)</script>\n```", "md");
  assert.match(md, /<h2>Título<\/h2>/);
  assert.match(md, /<strong>negrito<\/strong>/);
  assert.match(md, /<table>/);
  assert.match(md, /(?:&lt;|&#x3c;|&#60;)script>/i);
  assert.doesNotMatch(md, /<script>/);
  const mdx = await renderArticleBody("<Nota>\n\n**Aviso de teste**\n\n</Nota>", "mdx");
  assert.match(mdx, /article-note/);
  assert.match(mdx, /<strong>Aviso de teste<\/strong>/);
});

test("bloqueia código MDX, HTML bruto, tags/atributos não autorizados e links perigosos", async () => {
  for (const [body,ext] of [
    ["import fs from 'node:fs'\n\n# Teste","mdx"],["{process.env.SECRET}","mdx"],
    ["<script>alert(1)</script>","mdx"],["<Nota onClick={alert(1)}>Teste</Nota>","mdx"],
    ["<Componente />","mdx"],["<img src=x onerror=alert(1)>","md"],
    ["[perigo](javascript:alert%281%29)","md"],["[perigo][a]\n\n[a]: //host.test","md"],
    ["![imagem](https://example.org/image.png)","md"],["# H1 duplicado","md"],
  ]) await assert.rejects(renderArticleBody(body,ext));
});
