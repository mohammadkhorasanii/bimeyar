"use client";

import { useLayoutEffect, useState } from "react";
import type { OtpChallenge } from "@/lib/api/auth";

type Step<Details> =
  | { name: "details" }
  | { name: "code"; details: Details; challenge: OtpChallenge }
  | { name: "password"; details: Details }
  | { name: "done" };

/** Steps shared by registration and password reset. */
export function useEmailFlow<Details>() {
  const [step, setStep] = useState<Step<Details>>({ name: "details" });
  // Kept when going back, so the visitor can correct one field.
  const [details, setDetails] = useState<Details | null>(null);

  // Hidden routes stay mounted, so do not leave personal data behind.
  useLayoutEffect(
    () => () => {
      setStep({ name: "details" });
      setDetails(null);
    },
    [],
  );

  return {
    step,
    details,
    codeSent(sentDetails: Details, challenge: OtpChallenge) {
      setDetails(sentDetails);
      setStep({ name: "code", details: sentDetails, challenge });
    },
    codeVerified() {
      if (details) setStep({ name: "password", details });
    },
    finish: () => setStep({ name: "done" }),
    restart: () => setStep({ name: "details" }),
  };
}
