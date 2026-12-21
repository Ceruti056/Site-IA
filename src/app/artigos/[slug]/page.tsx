import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exportableArticles, findExportableArticle, readArticles, renderArticleBody } from "@/lib/content/articles";
import { FoundationLink } from "@/components/layout/foundation-link";

export const dynamicParams = false;

export function generateStaticParams() {
  return exportableArticles(readArticles()).map(({ metadata }) => ({ slug: metadata.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = findExportableArticle((await params).slug);
  if (!article) notFound();
  const { metadata } = article;
  return {
    title: metadata.title,
    description: metadata.description,
    robots: { index: false, follow: false },
    openGraph: { title: metadata.title, description: metadata.description, type: "article", locale: "pt_BR" },
  };
}

const formatDate = (date: string) => new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z"));

export default async function ArticlePage({ params }: Props) {
  const article = findExportableArticle((await params).slug);
  if (!article) notFound();
  const { metadata } = article;
  const html = await renderArticleBody(article.body, article.extension);
  return (
    <div className="site-container article-shell">
      <nav className="article-breadcrumb" aria-label="Localização">
        <FoundationLink section="inicio">Início</FoundationLink>
        <span aria-hidden="true">/</span>
        <FoundationLink section="blog">Conteúdo</FoundationLink>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Artigo</span>
      </nav>
      <article className="article-document" aria-labelledby="article-title">
        <header className="article-heading">
          {metadata.status === "exemplo" && <p className="article-preview">Demonstração técnica · Não publicado</p>}
          <h1 id="article-title">{metadata.title}</h1>
          <p className="article-lede">{metadata.description}</p>
          <dl className="article-meta">
            <div><dt>Autor</dt><dd>{metadata.author}</dd></div>
            {metadata.reviewer && <div><dt>Revisão</dt><dd>{metadata.reviewer}</dd></div>}
            {metadata.publishedAt && <div><dt>Publicação</dt><dd><time dateTime={metadata.publishedAt}>{formatDate(metadata.publishedAt)}</time></dd></div>}
            <div><dt>Atualização</dt><dd><time dateTime={metadata.updatedAt}>{formatDate(metadata.updatedAt)}</time></dd></div>
          </dl>
        </header>
        {/* HTML produzido apenas por AST restrito e sanitização rehype em build time. */}
        <div className="article-prose" dangerouslySetInnerHTML={{ __html: html }} />
        {metadata.sources.length > 0 && (
          <section className="article-sources" aria-labelledby="sources-title">
            <h2 id="sources-title">Fontes</h2>
            <ul>{metadata.sources.map((source) => <li key={source.url}><a href={source.url}>{source.title}</a></li>)}</ul>
          </section>
        )}
      </article>
      <FoundationLink className="article-back" section="blog">Voltar ao conteúdo</FoundationLink>
    </div>
  );
}
