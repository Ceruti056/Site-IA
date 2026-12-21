import type { ComponentPropsWithoutRef } from "react";
import type { foundationNavigation } from "@/config/navigation";

type SectionId = (typeof foundationNavigation)[number]["id"];
type FoundationLinkProps = Omit<ComponentPropsWithoutRef<"a">, "href"> & {
  section: SectionId;
};

/** Use native fragment navigation: no client router or server is required to scroll or return from 404. */
export function FoundationLink({ section, ...props }: FoundationLinkProps) {
  return <a {...props} href={`/#${section}`} />;
}
