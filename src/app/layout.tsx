import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Gavenx — Inteligência artificial, sem complicação", template: "%s | Gavenx" },
  description: "Portal de conteúdo sobre ferramentas de inteligência artificial.",
  // A fundação ainda não é conteúdo aprovado para publicação.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        <a className="skip-link" href="#conteudo-principal">Ir para o conteúdo</a>
        <SiteHeader />
        <main id="conteudo-principal" tabIndex={-1} className="site-main">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
