"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiClientError } from "@/lib/api";
import { homeFor, saveSession } from "@/lib/auth/session";
import { config } from "@/lib/config";

/** WEB-01 shell of the sign-in screen; WEB-03 completes first sign-in and error states. */
export function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    try {
      const session = await api.login({
        email: String(form.get("email") ?? ""),
        password: String(form.get("password") ?? ""),
      });
      saveSession(session);
      const next = params.get("next");
      router.replace(next?.startsWith("/") ? next : homeFor(session.user.role));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "تعذّر الاتصال بالخادم.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>تسجيل الدخول</CardTitle>
        <CardDescription>للصيدليات وفريق الإدارة</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {params.get("reason") === "expired" && (
          <Alert>
            <AlertDescription>انتهت الجلسة. سجّل الدخول مرة تانية.</AlertDescription>
          </Alert>
        )}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">البريد الإلكتروني</Label>
            <Input id="email" name="email" type="email" dir="ltr" required autoComplete="username" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">كلمة المرور</Label>
            <Input id="password" name="password" type="password" dir="ltr" required autoComplete="current-password" />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "جاري الدخول…" : "دخول"}
          </Button>
        </form>
        {config.dataSource === "mock" && (
          <p className="text-center text-xs text-muted-foreground">
            وضع البيانات التجريبية: إيميل يبدأ بـ admin يفتح لوحة الإدارة، وأي إيميل تاني يفتح لوحة الصيدلية.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
