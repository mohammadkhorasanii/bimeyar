import type { ComponentProps } from "react";

const variants = {
  primary: "bg-navy-800 text-white hover:bg-navy-900",
  outline: "border border-navy-200 text-navy-900 hover:bg-navy-50",
  inverse: "bg-white text-navy-950 hover:bg-navy-100",
  inverseOutline: "border border-white/40 text-white hover:bg-white/10",
};

export type ButtonVariant = keyof typeof variants;

export function buttonClassName(variant: ButtonVariant): string {
  return `inline-flex min-h-12 items-center justify-center rounded-md px-6 py-2 font-semibold transition-colors disabled:pointer-events-none disabled:text-muted aria-disabled:opacity-70 ${variants[variant]}`;
}

type ButtonProps = Omit<ComponentProps<"button">, "className"> & {
  variant?: ButtonVariant;
};

export function Button({
  variant = "primary",
  type = "button",
  ...props
}: ButtonProps) {
  return <button {...props} type={type} className={buttonClassName(variant)} />;
}
