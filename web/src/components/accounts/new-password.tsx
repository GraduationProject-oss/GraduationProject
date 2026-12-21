"use client";

import { useState } from "react";
import { passwordProblem } from "@/lib/password";
import { PasswordField } from "./fields";

/** The new-password pair shared by recovery and the account page. */
export function useNewPassword() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [attempted, setAttempted] = useState(false);
  const problem = passwordProblem(password);
  const matches = password === confirmation;
  return {
    password,
    /** Shows the field errors and says whether the pair can be sent. */
    check() { setAttempted(true); return !problem && matches; },
    reset() { setPassword(""); setConfirmation(""); setAttempted(false); },
    fields: <>
      <PasswordField label="كلمة المرور الجديدة" value={password} required autoComplete="new-password"
        onChange={(event) => setPassword(event.target.value)} error={attempted ? problem : undefined}
        hint="10 أحرف على الأقل وفيها رقم." />
      <PasswordField label="تأكيد كلمة المرور" value={confirmation} required autoComplete="new-password"
        onChange={(event) => setConfirmation(event.target.value)}
        error={(attempted || confirmation) && !matches ? "كلمتين المرور مش زي بعض." : undefined} />
    </>,
  };
}
