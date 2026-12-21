import type { ReactNode } from "react";

type FormatCardProps = {
  id: string;
  title: string;
  description: string;
  tone: "primary" | "accent" | "secondary";
  symbol: ReactNode;
};

export function FormatCard({ id, title, description, tone, symbol }: FormatCardProps) {
  return (
    <section id={id} tabIndex={-1} className="format-card" data-tone={tone} aria-labelledby={`${id}-title`}>
      <div className="format-icon" aria-hidden="true">{symbol}</div>
      <h3 id={`${id}-title`}>{title}</h3>
      <p>{description}</p>
    </section>
  );
}
