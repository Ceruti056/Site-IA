import Link from "next/link";
import { FormatCard } from "@/components/layout/format-card";

export default function Home() {
  return (
    <>
      <section id="inicio" tabIndex={-1} className="hero" aria-labelledby="hero-title">
        <div className="site-container hero-inner">
          <div className="hero-copy">
            <p className="hero-kicker">IA aplicada à vida real</p>
            <h1 id="hero-title">Inteligência artificial, <span>sem complicação.</span></h1>
            <p className="hero-description">Descubra ferramentas, aprenda a usar IA e encontre as melhores soluções para transformar seu trabalho e seus estudos.</p>
            <a className="primary-action" href="#blog">Explorar o Gavenx <span className="action-arrow" aria-hidden="true" /></a>
          </div>
          <div className="hero-aside">
            <div className="hero-visual" aria-hidden="true">
              <div className="orbit orbit-one" />
              <div className="orbit orbit-two" />
              <div className="orbit orbit-three" />
              <div className="visual-core"><span /><span /><span /><span /></div>
              <div className="visual-dot dot-one" />
              <div className="visual-dot dot-two" />
              <div className="visual-dot dot-three" />
            </div>
            <p>Para profissionais, estudantes e pequenas empresas.</p>
          </div>
        </div>
      </section>

      <section id="blog" tabIndex={-1} className="site-container editorial-section" aria-labelledby="blog-title">
        <div className="section-heading">
          <h2 id="blog-title">Encontre o conteúdo certo para você</h2>
          <p>Os primeiros artigos estão em preparação.</p>
          <Link className="article-demo-link" href="/artigos/exemplo-de-fundacao/" prefetch={false}>Ver demonstração técnica de artigo <span aria-hidden="true">→</span></Link>
        </div>
        <div className="format-grid">
          <FormatCard id="guias" title="Guias e tutoriais" tone="primary" symbol={<span className="symbol-guide" />} description="Aprenda, passo a passo, como utilizar ferramentas de IA em situações reais." />
          <FormatCard id="reviews" title="Reviews" tone="accent" symbol={<span className="symbol-review" />} description="Conheça os recursos, limitações e possibilidades de uso de cada ferramenta." />
          <FormatCard id="comparativos" title="Comparativos" tone="secondary" symbol={<span className="symbol-compare" />} description="Entenda as diferenças entre soluções e decida qual atende melhor às suas necessidades." />
        </div>
      </section>

      <section id="sobre" tabIndex={-1} className="about-section" aria-labelledby="about-title">
        <div className="site-container about-inner">
          <h2 id="about-title">Sobre o Gavenx</h2>
          <div>
            <p>O Gavenx nasce para tornar a inteligência artificial mais acessível. Nosso objetivo é reunir conteúdo original em português, com explicações claras e orientações práticas.</p>
            <p>O acesso aos artigos será público, sem necessidade de cadastro para leitura.</p>
          </div>
        </div>
      </section>
    </>
  );
}
