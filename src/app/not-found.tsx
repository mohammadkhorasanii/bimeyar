import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = { title: "صفحه پیدا نشد" };

export default function NotFound() {
  return (
    <Container className="py-24">
      <h1 className="text-3xl font-bold text-navy-950">صفحه پیدا نشد</h1>
      <p className="mt-3 mb-8 text-muted">
        نشانی را بررسی کنید یا به صفحه اصلی برگردید.
      </p>
      <ButtonLink href="/">بازگشت به صفحه اصلی</ButtonLink>
    </Container>
  );
}
