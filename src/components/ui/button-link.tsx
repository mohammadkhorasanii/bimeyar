import type { ComponentProps } from "react";
import { buttonClassName, type ButtonVariant } from "./button";
import { HashLink } from "./hash-link";

type ButtonLinkProps = Omit<ComponentProps<typeof HashLink>, "className"> & {
  variant?: ButtonVariant;
};

export function ButtonLink({ variant = "primary", ...props }: ButtonLinkProps) {
  return <HashLink {...props} className={buttonClassName(variant)} />;
}
