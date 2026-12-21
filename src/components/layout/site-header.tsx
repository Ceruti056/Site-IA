"use client";

import { useRef, useState } from "react";
import { foundationNavigation } from "@/config/navigation";
import { Brand } from "./brand";
import { FoundationLink } from "./foundation-link";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  function closeWithFocus() {
    setOpen(false);
    toggleRef.current?.focus();
  }

  return (
    <header
      className="site-header"
      onKeyDown={(event) => {
        if (open && event.key === "Escape" && toggleRef.current?.getClientRects().length) {
          event.preventDefault();
          closeWithFocus();
        }
      }}
      onBlur={(event) => {
        if (open && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <div className="site-container header-inner">
        <Brand />
        <button
          ref={toggleRef}
          className="menu-toggle"
          type="button"
          aria-expanded={open}
          aria-controls="navegacao-principal"
          onClick={() => setOpen((value) => !value)}
        >
          <span className="menu-symbol" aria-hidden="true"><span /><span /></span>
          {open ? "Fechar" : "Menu"}
        </button>
        <nav id="navegacao-principal" className="primary-navigation" aria-label="Navegação principal" data-open={open}>
          <ul>
            {foundationNavigation.map(({ label, id }) => (
              <li key={id}>
                <FoundationLink section={id} onClick={() => setOpen(false)}>
                  {label}
                </FoundationLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
