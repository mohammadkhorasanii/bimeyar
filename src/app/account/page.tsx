import type { Metadata } from "next";
import { AccountDetails } from "@/components/account/account-details";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = {
  title: "حساب من",
  robots: { index: false },
};

export default function AccountPage() {
  return (
    <div className="h-full bg-navy-50 py-12 sm:py-20">
      <Container>
        <div className="mx-auto max-w-md rounded-lg border border-line bg-white p-6 sm:p-8">
          <h1 className="mb-6 text-2xl font-bold text-navy-950">حساب من</h1>
          <AccountDetails />
        </div>
      </Container>
    </div>
  );
}
