import { Brand } from "./brand";
import { FoundationLink } from "./foundation-link";
import { foundationNavigation } from "@/config/navigation";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-container footer-inner">
        <div className="footer-brand">
          <Brand />
          <p>Inteligência artificial para o dia a dia.</p>
        </div>
        <nav aria-label="Navegação do rodapé">
          <ul className="footer-links">
            {foundationNavigation.filter(({ id }) => id !== "inicio").map(({ label, id }) => (
              <li key={id}><FoundationLink section={id}>{label}</FoundationLink></li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="site-container footer-bottom">
        <p>Gavenx · Portal em desenvolvimento</p>
        <FoundationLink section="inicio">Voltar ao início <span aria-hidden="true">↑</span></FoundationLink>
      </div>
    </footer>
  );
}
