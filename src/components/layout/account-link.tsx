"use client";

import Link from "next/link";
import { useSession } from "@/lib/session";

export function AccountLink() {
  const isSignedIn = useSession().status === "signed_in";

  return (
    <Link
      href={isSignedIn ? "/account" : "/login"}
      className="flex min-h-11 items-center px-1 text-sm font-semibold whitespace-nowrap text-navy-900 hover:text-navy-700 sm:px-2 sm:text-base"
    >
      {isSignedIn ? "حساب من" : "ورود/ثبت‌نام"}
    </Link>
  );
}
