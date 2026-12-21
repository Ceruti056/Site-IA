import { FoundationLink } from "./foundation-link";

export function Brand() {
  return (
    <FoundationLink className="brand" section="inicio" aria-label="Gavenx — início">
      <span className="brand-mark" aria-hidden="true">G</span>
      <span className="brand-name">gaven<span>x</span></span>
    </FoundationLink>
  );
}
