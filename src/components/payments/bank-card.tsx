"use client";

import { useState } from "react";
import type { BankTransferDetails } from "@/lib/api/payments";
import { formatAccountNumber } from "@/lib/payments";

/** The card that the client transfers the money to. */
export function BankCard({ card }: { card: BankTransferDetails }) {
  const [copied, setCopied] = useState<boolean | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(card.card_number);
      setCopied(true);
    } catch {
      // Browsers may refuse, for example without HTTPS.
      setCopied(false);
    }
  }

  return (
    <div className="on-dark rounded-lg bg-navy-950 p-5 text-white">
      <p className="text-sm text-navy-200">شماره کارت</p>
      <p
        dir="ltr"
        className="my-1 text-right text-lg font-bold whitespace-nowrap sm:text-2xl"
      >
        {formatAccountNumber(card.card_number)}
      </p>
      <p className="break-words">
        به نام <bdi>{card.account_holder}</bdi>، بانک{" "}
        <bdi>{card.bank_name}</bdi>
      </p>
      <button
        type="button"
        onClick={copy}
        className="mt-2 min-h-10 font-semibold underline underline-offset-4"
      >
        کپی شماره کارت
      </button>
      <p role="status" className="text-sm empty:hidden">
        {copied === true && "شماره کارت کپی شد."}
        {copied === false && "کپی نشد. شماره را دستی وارد کنید."}
      </p>
    </div>
  );
}
