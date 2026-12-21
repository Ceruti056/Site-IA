import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseDocument } from "yaml";
import { z } from "zod";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkMdx from "remark-mdx";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import type { Root as HtmlRoot, Element } from "hast";

const MAX_FILE_BYTES = 96 * 1024;
const MAX_ARTICLES = 500;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const EXAMPLE_SLUG = "exemplo-de-fundacao";
// A indexação de produção exigirá outra etapa autorizada.
const PUBLIC_INDEXING_ENABLED = false;
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const epoch = Date.parse(value);
  return Number.isFinite(epoch) && new Date(epoch).toISOString().slice(0, 10) === value;
}, "Data inválida");
const slug = z.string().min(1).max(80).regex(SLUG);
const text = (max: number) => z.string().trim().min(1).max(max);

function hasInvalidUrlChar(value: string) {
  return value.includes("\\") || [...value].some((character) => {
    const code = character.charCodeAt(0);
    return code < 32 || code === 127;
  });
}

function httpsUrl(value: string) {
  if (hasInvalidUrlChar(value)) return false;
  try {
    const url = new URL(value);
    return /^https:\/\//i.test(value) && url.protocol === "https:" && !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
}

export const articleMetadataSchema = z.strictObject({
  id: z.uuid(),
  locale: z.literal("pt-BR"),
  slug,
  title: text(120),
  description: text(200),
  author: text(100),
  reviewer: text(100).nullable(),
  category: slug,
  type: z.enum(["tutorial", "review", "comparativo", "guia", "lista"]),
  status: z.enum(["rascunho", "exemplo", "publicado"]),
  publishedAt: date.nullable(),
  updatedAt: date,
  sources: z.array(z.strictObject({ title: text(160), url: z.string().max(2048).refine(httpsUrl, "Use URL HTTPS") })).max(30),
}).superRefine((data, ctx) => {
  if (data.status === "publicado") {
    if (!data.publishedAt || !data.reviewer || data.sources.length === 0) {
      ctx.addIssue({ code: "custom", message: "Artigo publicado exige data, revisor e fontes" });
    }
    if (data.publishedAt && data.publishedAt > data.updatedAt) {
      ctx.addIssue({ code: "custom", message: "Atualização anterior à publicação" });
    }
  } else if (data.publishedAt !== null) {
    ctx.addIssue({ code: "custom", message: "Conteúdo não publicado não pode ter data de publicação" });
  }
  if (data.status === "exemplo" && data.slug !== EXAMPLE_SLUG) {
    ctx.addIssue({ code: "custom", message: "Status exemplo reservado à demonstração técnica" });
  }
  if (data.slug === EXAMPLE_SLUG && data.status === "publicado") {
    ctx.addIssue({ code: "custom", message: "A demonstração não pode ser publicada" });
  }
});

export type ArticleMetadata = z.infer<typeof articleMetadataSchema>;
export type Article = { metadata: ArticleMetadata; body: string; extension: "md" | "mdx" };

export function parseArticle(source: string, filename: string): Article {
  if (Buffer.byteLength(source, "utf8") > MAX_FILE_BYTES) throw new Error("Artigo acima do limite");
  const name = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.(md|mdx)$/.exec(filename);
  if (!name) throw new Error("Nome de arquivo inválido");
  const normalized = source.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const frontmatter = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(normalized);
  if (!frontmatter || frontmatter[1].length > 12000) throw new Error("Frontmatter YAML ausente ou excessivo");
  const doc = parseDocument(frontmatter[1], { schema: "core", uniqueKeys: true });
  if (doc.errors.length || doc.warnings.length) throw new Error("Frontmatter YAML inválido");
  const metadata = articleMetadataSchema.parse(doc.toJS({ maxAliasCount: 0 }));
  if (name[1] !== metadata.slug) throw new Error("Slug deve corresponder ao nome de arquivo");
  const body = normalized.slice(frontmatter[0].length).trim();
  if (!body) throw new Error("Corpo do artigo vazio");
  return { metadata, body, extension: name[2] === "mdx" ? "mdx" : "md" };
}

export function readArticles(directory = join(process.cwd(), "content", "pt-BR", "artigos")): Article[] {
  const entries = readdirSync(directory, { withFileTypes: true }).filter((entry) => /\.(md|mdx)$/.test(entry.name));
  if (entries.length > MAX_ARTICLES) throw new Error("Catálogo acima do limite");
  const ids = new Set<string>(), slugs = new Set<string>();
  return entries.sort((a,b) => a.name.localeCompare(b.name)).map((entry) => {
    if (!entry.isFile() || statSync(join(directory, entry.name)).size > MAX_FILE_BYTES) throw new Error("Arquivo de conteúdo inválido");
    const article = parseArticle(readFileSync(join(directory, entry.name), "utf8"), entry.name);
    if (slugs.has(article.metadata.slug)) throw new Error("Slug duplicado: " + article.metadata.slug);
    if (ids.has(article.metadata.id)) throw new Error("ID duplicado: " + article.metadata.id);
    slugs.add(article.metadata.slug);
    ids.add(article.metadata.id);
    return article;
  });
}

export function exportableArticles(articles: Article[]) {
  return articles.filter(({ metadata }) => metadata.status === "exemplo" || metadata.status === "publicado");
}

export function indexableArticles(articles: Article[]) {
  return articles.filter(({ metadata }) => PUBLIC_INDEXING_ENABLED && metadata.status === "publicado");
}

export function findExportableArticle(slug: string, articles = readArticles()) {
  if (!SLUG.test(slug) || slug.length > 80) return undefined;
  return exportableArticles(articles).find((article) => article.metadata.slug === slug);
}

type AstNode = {
  type: string;
  name?: string | null;
  attributes?: unknown[];
  children?: AstNode[];
  url?: string;
  depth?: number;
  data?: Record<string, unknown>;
};
const allowedNodes = new Set([
  "root", "paragraph", "text", "heading", "thematicBreak", "list", "listItem", "blockquote",
  "link", "linkReference", "definition", "inlineCode", "code", "emphasis", "strong", "delete",
  "table", "tableRow", "tableCell", "break",
]);

function safeLink(url: string) {
  if (hasInvalidUrlChar(url)) return false;
  if (url.startsWith("#")) return /^#[a-zA-Z0-9_-]+$/.test(url);
  if (url.startsWith("/") && !url.startsWith("//")) {
    // URLs internas precisam ser caminhos reais do próprio portal, nunca redirecionamentos de protocolo.
    try { return new URL(url, "https://gavenx.com").origin === "https://gavenx.com"; }
    catch { return false; }
  }
  return httpsUrl(url);
}

function restrictAst(node: AstNode) {
  if (node.type === "mdxJsxFlowElement" && node.name === "Nota" && node.attributes?.length === 0) {
    // Componente editorial restrito: converter para HTML sem executar código MDX.
    node.type = "blockquote";
    node.data = { hProperties: { className: ["article-note"] } };
    delete node.name;
    delete node.attributes;
  }
  if (!allowedNodes.has(node.type)) throw new Error("Sintaxe de conteúdo não permitida: " + node.type);
  if (node.type === "heading" && node.depth === 1) throw new Error("Use H2 ou níveis inferiores no corpo; H1 vem dos metadados");
  if ((node.type === "link" || node.type === "definition") && (!node.url || !safeLink(node.url))) {
    throw new Error("URL não permitida no conteúdo");
  }
  for (const child of node.children ?? []) restrictAst(child);
}

// Executado após sanitização: adiciona apenas estrutura e atributos estáticos, sem conteúdo externo.
function tableRegions() {
  return (tree: HtmlRoot) => {
    function walk(parent: HtmlRoot | Element) {
      parent.children.forEach((child, index) => {
        if (child.type !== "element") return;
        if (child.tagName === "table") {
          parent.children[index] = {
            type: "element", tagName: "div", properties: { className: ["article-table-wrap"] },
            children: [
              { type: "element", tagName: "p", properties: { className: ["article-table-hint"] }, children: [{ type: "text", value: "Deslize a tabela para ver todas as colunas." }] },
              { type: "element", tagName: "div", properties: { className: ["article-table"], role: "region", ariaLabel: "Tabela de conteúdo", tabIndex: 0 }, children: [child] },
            ],
          };
        } else walk(child);
      });
    }
    walk(tree);
  };
}

export async function renderArticleBody(body: string, extension: Article["extension"]): Promise<string> {
  if (Buffer.byteLength(body, "utf8") > MAX_FILE_BYTES) throw new Error("Artigo acima do limite");
  const parser = unified().use(remarkParse).use(remarkGfm);
  if (extension === "mdx") parser.use(remarkMdx);
  const processor = parser
    .use(remarkRehype)
    .use(rehypeSanitize, {
      ...defaultSchema,
      attributes: {
        ...defaultSchema.attributes,
        blockquote: [...(defaultSchema.attributes?.blockquote ?? []), ["className", "article-note"]],
      },
    })
    .use(tableRegions)
    .use(rehypeStringify);
  const tree = processor.parse(body);
  restrictAst(tree as unknown as AstNode);
  return String(processor.stringify(await processor.run(tree)));
}
