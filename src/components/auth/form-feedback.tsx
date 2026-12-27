import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** Submit button and error message that end every account form. */
export function FormFeedback({
  isPending,
  message,
  children,
}: {
  isPending: boolean;
  message: string | null;
  children: ReactNode;
}) {
  return (
    <>
      {/* Not `disabled`, which would drop the keyboard focus. */}
      <Button type="submit" aria-disabled={isPending}>
        {isPending ? "کمی صبر کنید…" : children}
      </Button>
      <p role="alert" className="font-medium text-red-700 empty:hidden">
        {message}
      </p>
    </>
  );
}
