import { HashLink } from "@/components/ui/hash-link";

export function NavLink({
  sectionId,
  label,
  isActive,
  className,
  onNavigate,
}: {
  sectionId: string;
  label: string;
  isActive: boolean;
  className: string;
  onNavigate?: () => void;
}) {
  return (
    <HashLink
      href={`/#${sectionId}`}
      onNavigate={onNavigate}
      aria-current={isActive ? "location" : undefined}
      className={className}
    >
      {label}
    </HashLink>
  );
}
