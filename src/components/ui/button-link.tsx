import type { ComponentProps } from "react";
import { HashLink } from "./hash-link";

const variants = {
  primary: "bg-navy-800 text-white hover:bg-navy-900",
  outline: "border border-navy-200 text-navy-900 hover:bg-navy-50",
  inverse: "bg-white text-navy-950 hover:bg-navy-100",
  inverseOutline: "border border-white/40 text-white hover:bg-white/10",
};

type ButtonLinkProps = Omit<ComponentProps<typeof HashLink>, "className"> & {
  variant?: keyof typeof variants;
};

export function ButtonLink({ variant = "primary", ...props }: ButtonLinkProps) {
  return (
    <HashLink
      {...props}
      className={`inline-flex min-h-12 items-center justify-center rounded-md px-6 py-2 font-semibold transition-colors ${variants[variant]}`}
    />
  );
}
