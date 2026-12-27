import { HashLink } from "@/components/ui/hash-link";

export function NavLink({
  sectionId,
  label,
  isActive,
  className,
}: {
  sectionId: string;
  label: string;
  isActive: boolean;
  className: string;
}) {
  return (
    <HashLink
      href={`/#${sectionId}`}
      aria-current={isActive ? "location" : undefined}
      className={className}
    >
      {label}
    </HashLink>
  );
}
