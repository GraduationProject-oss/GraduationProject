"use client";

import { Eye, EyeOff, Lock, type LucideIcon } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";

export function Field({ label, icon: Icon, error, trailing, hint, id, ...input }: ComponentProps<"input"> & {
  label: string; icon?: LucideIcon; error?: string; trailing?: ReactNode; hint?: string;
}) {
  const generated = useId();
  const inputId = id ?? generated;
  return (
    <div className="pf-field">
      <label htmlFor={inputId}>{label}</label>
      <div className="pf-input" data-invalid={Boolean(error)}>
        {Icon && <Icon aria-hidden size={18} />}
        <input {...input} id={inputId} aria-invalid={error ? true : undefined} aria-describedby={error || hint ? inputId + "-hint" : undefined} />
        {trailing}
      </div>
      {(error || hint) && <small id={inputId + "-hint"} className={error ? "pf-field-error" : "pf-subtle"}>{error || hint}</small>}
    </div>
  );
}

export function PasswordField(props: Omit<ComponentProps<typeof Field>, "type" | "icon" | "trailing">) {
  const [visible, setVisible] = useState(false);
  return <Field {...props} icon={Lock} type={visible ? "text" : "password"} dir="ltr" className="text-right"
    trailing={<button className="pf-eye" type="button" aria-pressed={visible}
      aria-label={visible ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"} onClick={() => setVisible((value) => !value)}>
      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>} />;
}

export function StatusChip({ tone = "neutral", children }: { tone?: "good" | "bad" | "warn" | "neutral"; children: ReactNode }) {
  return <span className={"pf-chip pf-chip-" + tone}><span aria-hidden className="pf-chip-dot" />{children}</span>;
}
