"use client";

import Link from "next/link";
import type { ComponentProps } from "react";

type HashLinkProps = Omit<ComponentProps<typeof Link>, "href"> & {
  href: string;
};

/** A Link that also scrolls when the URL already has the target hash. */
export function HashLink({ href, onNavigate, ...props }: HashLinkProps) {
  return (
    <Link
      {...props}
      href={href}
      onNavigate={(event) => {
        const { pathname, hash } = window.location;
        // Next.js does not scroll again when the URL does not change.
        if (hash && href === pathname + hash) {
          document.getElementById(hash.slice(1))?.scrollIntoView();
        }
        onNavigate?.(event);
      }}
    />
  );
}
